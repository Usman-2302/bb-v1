# Section 2 Implementation Plan: The Bullet System

**Source Document:** [section_2_bullet_system.md](file:///c:/Users/HP/OneDrive/Desktop/bulletbrain/7bulletbrain/Final%20documentation/section_2_bullet_system.md)  
**Status:** 📋 Planning  
**Date:** 2026-01-24

---

## 📌 Section Summary

Section 2 defines the **Bullet System** - the core position sizing mechanism that ensures:
- Risk per trade stays ~1% regardless of capital size
- Scales smoothly from $80 to $10,000+
- Handles exchange minimums ($10 Binance limit)
- Adjusts for market regime (bull/bear/volatile)

---

## 🎯 Core Concepts

### What is a "Bullet"?
| Concept | Description |
|---------|-------------|
| **Definition** | One trading position slot with fixed dollar amount |
| **Purpose** | Limit concurrent positions, control risk |
| **Reserve Rule** | Always keep 1 bullet unused for emergencies |
| **Risk Standard** | Each bullet risks ~1% of total capital |

### Why Dynamic Bullets?
```
Fixed 7 bullets problem:
- $80:   7 × $11.43 = 14.3% per bullet ✅ (acceptable)
- $500:  7 × $71.43 = 14.3% per bullet ⚠️ (too concentrated)
- $2000: 7 × $285   = 14.3% per bullet ❌ (dangerous)

Dynamic solution:
- $80:   7 bullets  → 0.93% risk per trade
- $500:  18 bullets → 0.36% risk per trade  
- $2000: 20 bullets → 0.33% risk per trade
```

---

## 📁 Files to Implement

### File 1: `src/risk/BulletManager.js` (Main Class)

This is the **core file** - a complete class that handles all bullet logic.

```javascript
// KEY CONSTANTS
const EXCHANGE_MINIMUM = 10;      // Binance $10 minimum
const SAFETY_BUFFER = 1.15;       // 15% above minimum = $11.50
const TARGET_PERCENT = 0.06;      // Target 6% of capital per bullet
const MIN_BULLETS = 5;            // Minimum diversification
const MAX_BULLETS = 20;           // Maximum manageable
const MAX_CONCURRENT = 8;         // Never more than 8 active at once
const PARTIAL_EXIT_THRESHOLD = 35; // Need $35+ for 30% partial = $10.50
```

#### Class Methods:

| Method | Purpose | Returns |
|--------|---------|---------|
| `constructor(capital, regime)` | Initialize with capital and market regime | - |
| `calculateConfiguration()` | Calculate bullets, size, risk metrics | Config object |
| `getMaxActiveBullets()` | Get max concurrent based on regime | Number (2-8) |
| `canOpenNewPosition()` | Check if new trade allowed | {allowed, available, bulletSize} |
| `getExitStrategy(positionValue)` | Determine partial vs full exits | Strategy object |
| `getMinimumProfitTarget()` | Get min profit % by capital size | {percent, reason} |
| `getSummary()` | Complete bullet status | Full summary object |

---

### File 2: `src/risk/SmallAccountManager.js`

Handles the specific problem: **Binance $10 minimum blocks small partial exits**

```javascript
// THE PROBLEM:
// $11.43 position × 30% partial = $3.43 → REJECTED (< $10 minimum)

// THE SOLUTION:
class SmallAccountManager {
  PARTIAL_EXIT_THRESHOLD = 35;  // Position must be $35+ for partials
  
  canUsePartialExits(positionValue) {
    const partialSize = positionValue * 0.30;
    return partialSize >= 10;  // Binance minimum
  }
  
  getExitStrategy(positionValue) {
    if (!this.canUsePartialExits(positionValue)) {
      return 'TRAILING_STOP_FULL_POSITION';  // Exit 100% on trailing
    }
    return 'PARTIAL_THEN_TRAIL';  // Sell 30%, trail 70%
  }
}
```

#### Exit Rules by Capital:

| Capital | Bullet Size | Partial Exits? | Exit Strategy |
|---------|-------------|----------------|---------------|
| $80-$300 | $11-$30 | Only if position ≥$35 | Full position trailing |
| $300-$1000 | $30-$50 | Yes | Partial + trailing |
| $1000+ | $50+ | Yes | Advanced partials |

---

### File 3: `src/utils/feeCalculations.js`

Handles fee-aware profit calculations.

```javascript
// FEE STRUCTURE (Binance Spot)
const FEE_PERCENT = 0.002;  // 0.1% buy + 0.1% sell = 0.2% total

function calculateMinimumProfitTarget(capitalSize) {
  // Small accounts need bigger % to cover fees meaningfully
  if (capitalSize < 500) return 2.5;   // $80 × 2.5% = $2 profit
  if (capitalSize < 2000) return 2.0;  // $500 × 2.0% = $10 profit
  return 1.5;                          // $2000 × 1.5% = $30 profit
}

function calculateNetProfit(positionValue, profitPercent) {
  const grossProfit = positionValue * (profitPercent / 100);
  const fees = positionValue * FEE_PERCENT;
  return grossProfit - fees;
}
```

#### Minimum Profit Table:

| Capital | Min Target | Example ($11.43 bullet) | Net After Fees |
|---------|-----------|------------------------|----------------|
| $80-$500 | +2.5% | $11.43 × 2.5% = $0.29 gross | $0.27 net |
| $500-$2000 | +2.0% | $27.78 × 2.0% = $0.56 gross | $0.50 net |
| $2000+ | +1.5% | $100 × 1.5% = $1.50 gross | $1.30 net |

---

### File 4: `src/utils/atrPositionSizing.js`

ATR-based position sizing for volatility adjustment.

```javascript
function calculateATRPositionSize(totalCapital, entryPrice, atr) {
  const RISK_PERCENT = 0.01;      // 1% of capital
  const ATR_MULTIPLIER = 2;       // 2× ATR for stop distance
  const MIN_STOP = 0.02;          // 2% minimum stop
  const MAX_STOP = 0.08;          // 8% maximum stop
  
  // Risk amount in dollars
  const riskAmount = totalCapital * RISK_PERCENT;
  
  // Stop distance from ATR
  const stopDistance = ATR_MULTIPLIER * atr;
  let stopPercent = stopDistance / entryPrice;
  
  // Bound the stop (2-8%)
  stopPercent = Math.max(MIN_STOP, Math.min(MAX_STOP, stopPercent));
  
  // Position size = Risk / Stop%
  const positionSize = riskAmount / stopPercent;
  
  return {
    positionSize,
    stopPrice: entryPrice * (1 - stopPercent),
    stopPercent: stopPercent * 100,
    riskAmount
  };
}
```

#### ATR Examples:

| Market Condition | ATR | Stop % | Position Size ($80 capital) |
|-----------------|-----|--------|----------------------------|
| Calm (low volatility) | 1% | 2% (bounded) | $40 |
| Normal | 3% | 6% | $13.33 |
| Volatile (high ATR) | 5% | 8% (capped) | $10 |

**Key Insight:** Same $0.80 risk (1% of $80) regardless of volatility - just position size adjusts!

---

### File 5: `config/bulletConfig.js`

Central configuration for all bullet-related constants.

```javascript
export const BULLET_CONFIG = {
  // Exchange Limits
  EXCHANGE_MINIMUM: 10,
  SAFETY_BUFFER: 1.15,
  
  // Bullet Counts
  MIN_BULLETS: 5,
  MAX_BULLETS: 20,
  MAX_CONCURRENT: 8,
  RESERVE_BULLETS: 1,
  
  // Position Sizing
  TARGET_PERCENT: 0.06,
  PARTIAL_EXIT_THRESHOLD: 35,
  PARTIAL_EXIT_PERCENT: 0.30,
  
  // ATR Stops
  ATR_MULTIPLIER: 2,
  MIN_STOP_PERCENT: 0.02,
  MAX_STOP_PERCENT: 0.08,
  DEFAULT_STOP_PERCENT: 0.065,
  
  // Profit Targets by Capital
  PROFIT_TARGETS: {
    SMALL: { maxCapital: 500, percent: 2.5 },
    MEDIUM: { maxCapital: 2000, percent: 2.0 },
    LARGE: { maxCapital: Infinity, percent: 1.5 }
  },
  
  // Regime Multipliers for Active Bullets
  REGIME_MULTIPLIERS: {
    bull: 1.0,
    sideways: 1.0,
    bear: 0.4,
    volatile: 0.6
  }
};
```

---

## 📊 Capital Scaling Table (Reference)

```
┌──────────┬─────────┬────────┬──────────┬──────────┬────────────┐
│ Capital  │ Bullets │ Active │ Size/    │ % Per    │ Risk/Trade │
│          │         │        │ Bullet   │ Bullet   │ (% total)  │
├──────────┼─────────┼────────┼──────────┼──────────┼────────────┤
│ $80      │ 7       │ 6      │ $11.43   │ 14.3%    │ 0.93%      │
│ $100     │ 8       │ 7      │ $12.50   │ 12.5%    │ 0.81%      │
│ $150     │ 9       │ 8      │ $16.67   │ 11.1%    │ 0.72%      │
│ $200     │ 11      │ 10     │ $18.18   │ 9.1%     │ 0.59%      │
│ $350     │ 13      │ 12     │ $26.92   │ 7.7%     │ 0.50%      │
│ $500     │ 18      │ 17     │ $27.78   │ 5.6%     │ 0.36%      │
│ $750     │ 20      │ 19     │ $37.50   │ 5.0%     │ 0.33%      │
│ $1,000   │ 20      │ 19     │ $50.00   │ 5.0%     │ 0.33%      │
│ $2,000   │ 20      │ 19     │ $100.00  │ 5.0%     │ 0.33%      │
│ $5,000   │ 20      │ 19     │ $250.00  │ 5.0%     │ 0.33%      │
└──────────┴─────────┴────────┴──────────┴──────────┴────────────┘
```

---

## 🔄 Regime-Based Bullet Limits

Market regime affects how many bullets can be active:

| Regime | Multiplier | Example (20 total) | Reasoning |
|--------|------------|-------------------|-----------|
| Bull | 100% | 8 active max | Full capacity |
| Sideways | 100% | 8 active max | Normal trading |
| Bear | 40% | 3 active max | Reduce exposure |
| Volatile | 60% | 4 active max | Cautious mode |

```javascript
function getMaxActiveBullets(regime, totalBullets) {
  const baseCap = Math.min(totalBullets - 1, 8);  // Never more than 8
  const multipliers = { bull: 1.0, sideways: 1.0, bear: 0.4, volatile: 0.6 };
  return Math.max(2, Math.floor(baseCap * multipliers[regime]));
}
```

---

## ✅ Implementation Checklist

### Core Files
- [ ] Create `config/bulletConfig.js` with all constants
- [ ] Create `src/risk/BulletManager.js` main class
- [ ] Create `src/risk/SmallAccountManager.js` for small accounts
- [ ] Create `src/utils/feeCalculations.js` for fee logic
- [ ] Create `src/utils/atrPositionSizing.js` for ATR sizing

### BulletManager Methods
- [ ] `calculateConfiguration()` - Dynamic bullet formula
- [ ] `getMaxActiveBullets()` - Regime-based limits
- [ ] `canOpenNewPosition()` - Check availability + DB query
- [ ] `getExitStrategy()` - Partial vs full logic
- [ ] `getMinimumProfitTarget()` - Capital-based targets
- [ ] `getSummary()` - Complete status object

### Integration Points
- [ ] Pre-trade validation using `validateBulletAllocation()`
- [ ] Post-trade logging with `logBulletUsage()`
- [ ] Telegram notifications for bullet deployment

### Tests to Write
- [ ] `tests/unit/bulletManager.test.js`
  - Test scaling from $80 to $10,000
  - Test regime multipliers
  - Test partial exit thresholds
  - Test ATR position sizing bounds

---

## 🔗 Dependencies

### From Section 1:
- `CORE_CONSTANTS.MAX_RISK_PER_TRADE` (1%)
- `CORE_CONSTANTS.MAX_PORTFOLIO_HEAT` (8%)
- Error handling standards

### Required for This Section:
- MongoDB connection (for `Trade.countDocuments()`)
- Market regime detection (for `getMaxActiveBullets()`)
- ATR calculation function (for position sizing)

### Used by Future Sections:
- Section 4 (Safety Gates): `BulletAvailabilityGate`
- Section 5 (Exit System): `getExitStrategy()`, `getMinimumProfitTarget()`
- Section 6 (Risk Management): Portfolio heat calculations

---

## 🚨 Common Mistakes to Avoid

| ❌ Wrong | ✅ Right |
|----------|----------|
| Using all bullets at once | Max 8 active, keep 1 reserve |
| Partial exits on $11 positions | Check if 30% ≥ $10 first |
| Fixed 6.5% stop always | ATR-based stops (2-8% range) |
| Same bullets for $80 and $2000 | Dynamic calculation |
| Ignoring market regime | Reduce bullets in bear markets |

---

## 📝 Code Logic Flow

### When Opening a Trade:
```
1. Get current capital → BulletManager(capital, regime)
2. Check canOpenNewPosition() → Are bullets available?
3. Get bulletSize → How much to invest
4. Calculate ATR stop → Where to place stop loss
5. Validate risk < 1.5% → Safety check
6. Get exitStrategy() → Partial or full position?
7. Get minProfitTarget() → When to take profit?
8. Execute trade → Place order on Binance
9. Log bullet usage → Update database + Telegram
```

### Telegram Notification Format:
```
🔫 BULLET DEPLOYED

Coin: ETHUSDT
Bullet: 3/7
Size: $11.43
Risk: $0.74 (0.93%)

Active: 3/6
Available: 3
```

---

## 🎯 Validation Criteria

Before marking Section 2 complete:

- [ ] $80 capital → 7 bullets, 0.93% risk ✅
- [ ] $500 capital → 18 bullets, 0.36% risk ✅
- [ ] $2000 capital → 20 bullets, 0.33% risk ✅
- [ ] Max 8 concurrent in bull market ✅
- [ ] Max 3 concurrent in bear market ✅
- [ ] Partial exits blocked for positions < $35 ✅
- [ ] Min profit 2.5% for small accounts ✅

---

## Next Steps

After approval:
1. ✅ Implement the 5 files listed above
2. ➡️ Move to Section 3: Entry System (4 strategies + confluence)
