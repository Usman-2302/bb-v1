# Implement: Fee Calculations

**File to create:** `src/utils/feeCalculations.js`  
**Time estimate:** 15 minutes  
**Depends on:** `config/bulletConfig.js`

---

## 📋 What This File Does

Implements **fee-aware profit calculations**:
- Calculates actual net profit after fees
- Determines minimum profit targets by capital size
- Ensures trades are profitable after all costs

---

## 🔢 The Fee Math

```
Binance Spot Fees:
- Buy side:  0.1%
- Sell side: 0.1%
- Total:     0.2% (round-trip)

Example with $11.43 position:
- Entry fee: $11.43 × 0.1% = $0.0114
- Exit fee:  $11.43 × 0.1% = $0.0114  
- Total fees: $0.0228

Break-even: Need +0.2% just to cover fees
Realistic target: +2.5% for small accounts ($0.286 gross → $0.263 net)
```

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview Fee-aware profit calculations
 * 
 * Ensures trades are actually profitable after:
 * - Exchange fees (buy + sell)
 * - Minimum profit targets
 * - Capital size adjustments
 */

import { BULLET_CONFIG } from '../../config/bulletConfig.js';

// ============================================
// CONSTANTS
// ============================================

const FEE_PER_SIDE = BULLET_CONFIG.FEES.PER_SIDE;    // 0.001 (0.1%)
const ROUND_TRIP_FEE = BULLET_CONFIG.FEES.ROUND_TRIP; // 0.002 (0.2%)

// ============================================
// Core Fee Calculations
// ============================================

/**
 * Calculate total fees for a round-trip trade
 * @param {number} positionValue - Position value in USD
 * @returns {Object} Fee breakdown
 */
export function calculateTradeFees(positionValue) {
  const entryFee = positionValue * FEE_PER_SIDE;
  const exitFee = positionValue * FEE_PER_SIDE;
  const totalFees = positionValue * ROUND_TRIP_FEE;
  
  return {
    entryFee: Number(entryFee.toFixed(4)),
    exitFee: Number(exitFee.toFixed(4)),
    totalFees: Number(totalFees.toFixed(4)),
    breakEvenPercent: ROUND_TRIP_FEE * 100
  };
}

/**
 * Calculate net profit after fees
 * @param {number} positionValue - Position value in USD
 * @param {number} profitPercent - Gross profit as percentage
 * @returns {Object} Net profit details
 */
export function calculateNetProfit(positionValue, profitPercent) {
  const grossProfit = positionValue * (profitPercent / 100);
  const fees = calculateTradeFees(positionValue);
  const netProfit = grossProfit - fees.totalFees;
  const netPercent = (netProfit / positionValue) * 100;
  
  return {
    grossProfit: Number(grossProfit.toFixed(4)),
    totalFees: fees.totalFees,
    netProfit: Number(netProfit.toFixed(4)),
    netPercent: Number(netPercent.toFixed(2)),
    isProfitable: netProfit > 0
  };
}

// ============================================
// Minimum Profit Targets
// ============================================

/**
 * Get minimum profit target based on capital size
 * @param {number} capitalSize - Total capital in USD
 * @returns {Object} Target details
 */
export function getMinimumProfitTarget(capitalSize) {
  const { PROFIT_TARGETS } = BULLET_CONFIG;
  
  if (capitalSize < PROFIT_TARGETS.SMALL.maxCapital) {
    return {
      minPercent: PROFIT_TARGETS.SMALL.minProfitPercent,
      reason: PROFIT_TARGETS.SMALL.reason,
      tier: 'SMALL'
    };
  }
  
  if (capitalSize < PROFIT_TARGETS.MEDIUM.maxCapital) {
    return {
      minPercent: PROFIT_TARGETS.MEDIUM.minProfitPercent,
      reason: PROFIT_TARGETS.MEDIUM.reason,
      tier: 'MEDIUM'
    };
  }
  
  return {
    minPercent: PROFIT_TARGETS.LARGE.minProfitPercent,
    reason: PROFIT_TARGETS.LARGE.reason,
    tier: 'LARGE'
  };
}

/**
 * Check if profit meets minimum target
 * @param {number} capitalSize - Total capital
 * @param {number} positionValue - Position value
 * @param {number} profitPercent - Current profit %
 * @returns {Object} Evaluation result
 */
export function evaluateProfitTarget(capitalSize, positionValue, profitPercent) {
  const target = getMinimumProfitTarget(capitalSize);
  const netProfitData = calculateNetProfit(positionValue, profitPercent);
  
  if (profitPercent < target.minPercent) {
    return {
      meetsTarget: false,
      action: 'HOLD',
      currentPercent: profitPercent,
      targetPercent: target.minPercent,
      needMore: Number((target.minPercent - profitPercent).toFixed(2)),
      reason: `Profit ${profitPercent.toFixed(2)}% below minimum ${target.minPercent}%`
    };
  }
  
  return {
    meetsTarget: true,
    action: 'TAKE_PROFIT',
    currentPercent: profitPercent,
    targetPercent: target.minPercent,
    netProfit: netProfitData.netProfit,
    reason: `Profit ${profitPercent.toFixed(2)}% meets ${target.tier} target`
  };
}

// ============================================
// Trade Profitability Analysis
// ============================================

/**
 * Analyze full trade profitability
 * @param {Object} trade - Trade details
 * @returns {Object} Complete profitability analysis
 */
export function analyzeTradeProfitability(trade) {
  const { entryPrice, exitPrice, quantity, capitalAtEntry } = trade;
  
  const entryValue = entryPrice * quantity;
  const exitValue = exitPrice * quantity;
  const grossProfitDollar = exitValue - entryValue;
  const grossProfitPercent = ((exitPrice - entryPrice) / entryPrice) * 100;
  
  // Calculate fees
  const entryFee = entryValue * FEE_PER_SIDE;
  const exitFee = exitValue * FEE_PER_SIDE;
  const totalFees = entryFee + exitFee;
  
  // Net calculations
  const netProfitDollar = grossProfitDollar - totalFees;
  const netProfitPercent = (netProfitDollar / entryValue) * 100;
  const returnOnCapital = (netProfitDollar / capitalAtEntry) * 100;
  
  // Get target for comparison
  const target = getMinimumProfitTarget(capitalAtEntry);
  
  return {
    gross: {
      profitDollar: Number(grossProfitDollar.toFixed(4)),
      profitPercent: Number(grossProfitPercent.toFixed(2))
    },
    fees: {
      entry: Number(entryFee.toFixed(4)),
      exit: Number(exitFee.toFixed(4)),
      total: Number(totalFees.toFixed(4))
    },
    net: {
      profitDollar: Number(netProfitDollar.toFixed(4)),
      profitPercent: Number(netProfitPercent.toFixed(2)),
      returnOnCapital: Number(returnOnCapital.toFixed(2))
    },
    evaluation: {
      isProfitable: netProfitDollar > 0,
      metMinTarget: grossProfitPercent >= target.minPercent,
      targetPercent: target.minPercent
    }
  };
}

export default {
  calculateTradeFees,
  calculateNetProfit,
  getMinimumProfitTarget,
  evaluateProfitTarget,
  analyzeTradeProfitability
};
```

---

## 🎯 Usage Examples

```javascript
import { 
  calculateNetProfit, 
  evaluateProfitTarget,
  analyzeTradeProfitability 
} from './utils/feeCalculations.js';

// Example 1: Check if profit is enough
const profitCheck = evaluateProfitTarget(80, 11.43, 2.0);
console.log(profitCheck);
// { meetsTarget: false, action: 'HOLD', needMore: 0.5, ... }

// Example 2: Calculate net profit
const net = calculateNetProfit(11.43, 2.5);
console.log(net);
// { grossProfit: 0.2858, totalFees: 0.0229, netProfit: 0.2629, isProfitable: true }

// Example 3: Analyze completed trade
const analysis = analyzeTradeProfitability({
  entryPrice: 3200,
  exitPrice: 3280,
  quantity: 0.00357,  // $11.43 worth at entry
  capitalAtEntry: 80
});
console.log(analysis.net.returnOnCapital); // % return on total capital
```

---

## 📊 Profit Target Reference

| Capital | Min Target | Position Size | Net Profit |
|---------|-----------|---------------|------------|
| $80 | +2.5% | $11.43 | $0.26 |
| $500 | +2.0% | $27.78 | $0.50 |
| $2000 | +1.5% | $100.00 | $1.30 |

---

## 📖 Next Step

After completing this file → [05_atr_sizing.md](./05_atr_sizing.md)
