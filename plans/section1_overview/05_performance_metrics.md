# Implement: Performance Metrics Schema

**File to create:** `src/models/PerformanceMetrics.js`  
**Time estimate:** 20 minutes  
**Depends on:** Mongoose (`npm install mongoose`)

---

## 📋 What This File Does

Tracks the **Success Criteria** defined in Section 1:
- Tier 1: First 3 months
- Tier 2: Months 4-6
- Tier 3: Months 7-12

Also implements **Red Flag Detection** for automatic warnings.

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview MongoDB schema for tracking performance and success metrics
 * 
 * PRINCIPLE: Track progress against defined success criteria
 * - Automatic red flag detection
 * - Historical performance tracking
 * - Daily/weekly/monthly aggregations
 */

import mongoose from 'mongoose';

// ============================================
// DAILY METRICS SCHEMA
// ============================================

const DailyMetricsSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    unique: true,
    index: true
  },
  
  // Capital tracking
  startingCapital: { type: Number, required: true },
  endingCapital: { type: Number, required: true },
  dailyPnL: { type: Number, default: 0 },
  dailyPnLPercent: { type: Number, default: 0 },
  
  // Trade stats
  tradesOpened: { type: Number, default: 0 },
  tradesClosed: { type: Number, default: 0 },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  
  // Risk metrics
  maxDrawdown: { type: Number, default: 0 },
  portfolioHeatMax: { type: Number, default: 0 },
  
  // Flags
  hitDailyLossLimit: { type: Boolean, default: false },
  wasSystemPaused: { type: Boolean, default: false }
});

// ============================================
// MAIN PERFORMANCE METRICS SCHEMA
// ============================================

const PerformanceMetricsSchema = new mongoose.Schema({
  // Metadata
  periodStart: { type: Date, required: true },
  lastUpdated: { type: Date, default: Date.now },
  initialCapital: { type: Number, required: true },
  currentCapital: { type: Number, required: true },
  
  // ============================================
  // TIER 1 SUCCESS (First 3 Months)
  // ============================================
  tier1: {
    // Must stay >= $70 (87.5% of $80)
    accountBalance: { type: Number, default: 0 },
    balanceTarget: { type: Number, default: 70 },
    balanceMet: { type: Boolean, default: false },
    
    // Must be >= 50%
    winRate: { type: Number, default: 0 },
    winRateTarget: { type: Number, default: 0.50 },
    winRateMet: { type: Boolean, default: false },
    
    // Should be 0
    emotionalOverrides: { type: Number, default: 0 },
    
    // Target: 50+
    tradesCompleted: { type: Number, default: 0 },
    tradesTarget: { type: Number, default: 50 },
    tradesMet: { type: Boolean, default: false },
    
    // Overall tier status
    tierComplete: { type: Boolean, default: false }
  },
  
  // ============================================
  // TIER 2 SUCCESS (Months 4-6)
  // ============================================
  tier2: {
    // Win rate >= 55%
    winRate: { type: Number, default: 0 },
    winRateTarget: { type: Number, default: 0.55 },
    winRateMet: { type: Boolean, default: false },
    
    // Account >= $85
    accountBalance: { type: Number, default: 0 },
    balanceTarget: { type: Number, default: 85 },
    balanceMet: { type: Boolean, default: false },
    
    // Max drawdown <= 15%
    maxDrawdown: { type: Number, default: 0 },
    drawdownLimit: { type: Number, default: 0.15 },
    drawdownMet: { type: Boolean, default: false },
    
    // Profit factor > 1.5
    profitFactor: { type: Number, default: 0 },
    profitFactorTarget: { type: Number, default: 1.5 },
    profitFactorMet: { type: Boolean, default: false },
    
    // Overall tier status
    tierComplete: { type: Boolean, default: false }
  },
  
  // ============================================
  // TIER 3 SUCCESS (Months 7-12)
  // ============================================
  tier3: {
    // Win rate >= 58%
    winRate: { type: Number, default: 0 },
    winRateTarget: { type: Number, default: 0.58 },
    winRateMet: { type: Boolean, default: false },
    
    // Consistent monthly positives
    consecutivePositiveMonths: { type: Number, default: 0 },
    
    // 200+ trades
    tradesCompleted: { type: Number, default: 0 },
    tradesTarget: { type: Number, default: 200 },
    tradesMet: { type: Boolean, default: false },
    
    // Overall tier status
    tierComplete: { type: Boolean, default: false }
  },
  
  // ============================================
  // RED FLAGS
  // ============================================
  redFlags: {
    // Win rate < 45% for 30 days → Warning
    lowWinRateStreak: {
      active: { type: Boolean, default: false },
      daysBelow45: { type: Number, default: 0 },
      threshold: { type: Number, default: 30 }
    },
    
    // Drawdown > 20% → Pause
    highDrawdown: {
      active: { type: Boolean, default: false },
      currentDrawdown: { type: Number, default: 0 },
      threshold: { type: Number, default: 0.20 }
    },
    
    // Account < $50 → Stop
    criticalBalance: {
      active: { type: Boolean, default: false },
      currentBalance: { type: Number, default: 0 },
      threshold: { type: Number, default: 50 }
    },
    
    // 3 consecutive losing months → Stop
    consecutiveLosingMonths: {
      active: { type: Boolean, default: false },
      count: { type: Number, default: 0 },
      threshold: { type: Number, default: 3 }
    }
  },
  
  // ============================================
  // AGGREGATE STATS
  // ============================================
  allTime: {
    totalTrades: { type: Number, default: 0 },
    totalWins: { type: Number, default: 0 },
    totalLosses: { type: Number, default: 0 },
    totalPnL: { type: Number, default: 0 },
    bestTrade: { type: Number, default: 0 },
    worstTrade: { type: Number, default: 0 },
    avgWin: { type: Number, default: 0 },
    avgLoss: { type: Number, default: 0 }
  }
});

// ============================================
// METHODS
// ============================================

PerformanceMetricsSchema.methods.updateTierStatus = function() {
  // Update Tier 1
  this.tier1.balanceMet = this.currentCapital >= this.tier1.balanceTarget;
  this.tier1.winRateMet = this.tier1.winRate >= this.tier1.winRateTarget;
  this.tier1.tradesMet = this.tier1.tradesCompleted >= this.tier1.tradesTarget;
  this.tier1.tierComplete = this.tier1.balanceMet && 
                            this.tier1.winRateMet && 
                            this.tier1.tradesMet &&
                            this.tier1.emotionalOverrides === 0;
  
  // Update Tier 2 (only if Tier 1 complete)
  if (this.tier1.tierComplete) {
    this.tier2.winRateMet = this.tier2.winRate >= this.tier2.winRateTarget;
    this.tier2.balanceMet = this.currentCapital >= this.tier2.balanceTarget;
    this.tier2.drawdownMet = this.tier2.maxDrawdown <= this.tier2.drawdownLimit;
    this.tier2.profitFactorMet = this.tier2.profitFactor >= this.tier2.profitFactorTarget;
    this.tier2.tierComplete = this.tier2.winRateMet && 
                              this.tier2.balanceMet &&
                              this.tier2.drawdownMet &&
                              this.tier2.profitFactorMet;
  }
  
  // Update Tier 3 (only if Tier 2 complete)
  if (this.tier2.tierComplete) {
    this.tier3.winRateMet = this.tier3.winRate >= this.tier3.winRateTarget;
    this.tier3.tradesMet = this.tier3.tradesCompleted >= this.tier3.tradesTarget;
    this.tier3.tierComplete = this.tier3.winRateMet && 
                              this.tier3.tradesMet &&
                              this.tier3.consecutivePositiveMonths >= 3;
  }
  
  this.lastUpdated = new Date();
};

PerformanceMetricsSchema.methods.checkRedFlags = function() {
  const flags = [];
  
  // Check win rate streak
  if (this.redFlags.lowWinRateStreak.daysBelow45 >= 30) {
    this.redFlags.lowWinRateStreak.active = true;
    flags.push({ type: 'LOW_WIN_RATE', severity: 'WARNING' });
  }
  
  // Check drawdown
  if (this.redFlags.highDrawdown.currentDrawdown > 0.20) {
    this.redFlags.highDrawdown.active = true;
    flags.push({ type: 'HIGH_DRAWDOWN', severity: 'PAUSE' });
  }
  
  // Check critical balance
  if (this.currentCapital < 50) {
    this.redFlags.criticalBalance.active = true;
    flags.push({ type: 'CRITICAL_BALANCE', severity: 'STOP' });
  }
  
  // Check losing months
  if (this.redFlags.consecutiveLosingMonths.count >= 3) {
    this.redFlags.consecutiveLosingMonths.active = true;
    flags.push({ type: 'CONSECUTIVE_LOSSES', severity: 'STOP' });
  }
  
  return flags;
};

// ============================================
// STATICS
// ============================================

PerformanceMetricsSchema.statics.getOrCreate = async function(initialCapital = 80) {
  let metrics = await this.findOne({});
  
  if (!metrics) {
    metrics = new this({
      periodStart: new Date(),
      initialCapital: initialCapital,
      currentCapital: initialCapital,
      tier1: { accountBalance: initialCapital },
      tier2: { accountBalance: initialCapital },
      redFlags: {
        criticalBalance: { currentBalance: initialCapital }
      }
    });
    await metrics.save();
  }
  
  return metrics;
};

// ============================================
// EXPORT
// ============================================

export const PerformanceMetrics = mongoose.model('PerformanceMetrics', PerformanceMetricsSchema);
export const DailyMetrics = mongoose.model('DailyMetrics', DailyMetricsSchema);

export default { PerformanceMetrics, DailyMetrics };
```

---

## 🎯 Usage Examples

```javascript
import { PerformanceMetrics } from './models/PerformanceMetrics.js';

// Get or create metrics
const metrics = await PerformanceMetrics.getOrCreate(80);

// Update after a trade
metrics.tier1.tradesCompleted += 1;
metrics.allTime.totalTrades += 1;
metrics.tier1.winRate = metrics.allTime.totalWins / metrics.allTime.totalTrades;
metrics.updateTierStatus();
await metrics.save();

// Check for red flags
const flags = metrics.checkRedFlags();
if (flags.some(f => f.severity === 'STOP')) {
  await pauseSystem('Red flag triggered: ' + flags[0].type);
}
```

---

## 🧪 How to Test

```bash
# Requires MongoDB running
npm test tests/unit/performanceMetrics.test.js
```

---

## ✅ Section 1 Complete!

You have now created all files for Section 1:
- [x] `config/constants.js`
- [x] `config/enums.js`
- [x] `src/utils/errors.js`
- [x] `src/services/LoggerService.js`
- [x] `src/models/PerformanceMetrics.js`

**Next:** Move to [Section 2: Bullet System](../section2_bullet_system/00_overview.md)
