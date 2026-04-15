# Implement: ATR Position Sizing

**File to create:** `src/utils/atrPositionSizing.js`  
**Time estimate:** 20 minutes  
**Depends on:** `config/bulletConfig.js`, ATR indicator function

---

## 📋 What This File Does

Implements **volatility-adjusted position sizing**:
- Uses ATR (Average True Range) to set stop distances
- Adjusts position size to maintain consistent risk
- Bounds stops between 2% and 8%

---

## 🔢 The Math Explained

```
Goal: Risk exactly 1% of capital per trade, regardless of volatility

If market is CALM (low ATR):
- ATR suggests 2% stop
- Position can be LARGER (risk spread across smaller %)

If market is VOLATILE (high ATR):
- ATR suggests 6% stop  
- Position must be SMALLER (same $ risk over larger %)

Formula:
Position Size = Risk Amount ÷ Stop Percentage
```

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview ATR-based position sizing
 * 
 * Uses Average True Range to:
 * - Set dynamic stop-loss distances
 * - Adjust position sizes for volatility
 * - Maintain consistent risk per trade
 */

import { BULLET_CONFIG } from '../../config/bulletConfig.js';
import { debug } from '../services/LoggerService.js';

// ============================================
// CONSTANTS
// ============================================

const {
  ATR_MULTIPLIER,
  MIN_PERCENT,
  MAX_PERCENT,
  DEFAULT_PERCENT
} = BULLET_CONFIG.STOP_LOSS;

const RISK_PERCENT = 0.01; // 1% of capital per trade

// ============================================
// Main ATR Position Sizing Function
// ============================================

/**
 * Calculate position size based on ATR
 * @param {number} totalCapital - Total capital in USD
 * @param {number} entryPrice - Entry price in USD
 * @param {number} atr - ATR value (same currency as price)
 * @returns {Object} Position sizing details
 */
export function calculateATRPositionSize(totalCapital, entryPrice, atr) {
  // Calculate risk amount in dollars
  const riskAmount = totalCapital * RISK_PERCENT;
  
  // Calculate stop distance from ATR
  const stopDistance = ATR_MULTIPLIER * atr;
  let stopPercent = stopDistance / entryPrice;
  
  // Apply bounds (never less than 2%, never more than 8%)
  const boundApplied = stopPercent < MIN_PERCENT ? 'MIN' : 
                       stopPercent > MAX_PERCENT ? 'MAX' : 'NONE';
  stopPercent = Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, stopPercent));
  
  // Calculate position size: Risk / Stop%
  const positionSize = riskAmount / stopPercent;
  
  // Calculate stop price
  const stopPrice = entryPrice * (1 - stopPercent);
  
  debug('ATR position sizing calculated', {
    capital: totalCapital,
    atr,
    stopPercent: (stopPercent * 100).toFixed(2) + '%',
    positionSize: positionSize.toFixed(2),
    boundApplied
  });
  
  return {
    positionSize: Number(positionSize.toFixed(2)),
    stopPrice: Number(stopPrice.toFixed(2)),
    stopPercent: Number((stopPercent * 100).toFixed(2)),
    stopDistance: Number(stopDistance.toFixed(2)),
    riskAmount: Number(riskAmount.toFixed(2)),
    riskPercent: RISK_PERCENT * 100,
    atrValue: atr,
    atrMultiplier: ATR_MULTIPLIER,
    boundApplied,
    reasoning: `ATR ${atr.toFixed(2)}, Stop ${(stopPercent * 100).toFixed(1)}%, Risk $${riskAmount.toFixed(2)}`
  };
}

// ============================================
// Validate Position Size Against Bullet
// ============================================

/**
 * Validate ATR position size against bullet constraints
 * @param {number} atrSize - Size calculated by ATR
 * @param {number} bulletSize - Standard bullet size
 * @param {number} minOrderSize - Exchange minimum
 * @returns {Object} Validated size and adjustments
 */
export function validatePositionSize(atrSize, bulletSize, minOrderSize = 10) {
  // Check against exchange minimum
  if (atrSize < minOrderSize * BULLET_CONFIG.SAFETY_BUFFER) {
    return {
      valid: false,
      reason: `ATR size $${atrSize.toFixed(2)} below minimum $${(minOrderSize * BULLET_CONFIG.SAFETY_BUFFER).toFixed(2)}`,
      suggestion: 'Use standard bullet size instead',
      finalSize: bulletSize
    };
  }
  
  // Check if significantly larger than bullet
  if (atrSize > bulletSize * 1.5) {
    return {
      valid: true,
      capped: true,
      reason: `ATR size $${atrSize.toFixed(2)} capped to 1.5× bullet`,
      finalSize: Number((bulletSize * 1.5).toFixed(2))
    };
  }
  
  // Check if significantly smaller than bullet
  if (atrSize < bulletSize * 0.5) {
    return {
      valid: true,
      adjusted: true,
      reason: `ATR suggests smaller position due to high volatility`,
      finalSize: atrSize
    };
  }
  
  return {
    valid: true,
    finalSize: atrSize
  };
}

// ============================================
// Calculate Stop Loss Price
// ============================================

/**
 * Calculate stop loss with ATR
 * @param {number} entryPrice - Entry price
 * @param {number} atr - ATR value
 * @returns {Object} Stop loss details
 */
export function calculateATRStop(entryPrice, atr) {
  const stopDistance = ATR_MULTIPLIER * atr;
  let stopPercent = stopDistance / entryPrice;
  
  // Apply bounds
  stopPercent = Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, stopPercent));
  
  const stopPrice = entryPrice * (1 - stopPercent);
  
  return {
    stopPrice: Number(stopPrice.toFixed(2)),
    stopPercent: Number((stopPercent * 100).toFixed(2)),
    stopDistance: Number(stopDistance.toFixed(2)),
    isMinBound: stopPercent === MIN_PERCENT,
    isMaxBound: stopPercent === MAX_PERCENT
  };
}

// ============================================
// Decision Logic: ATR vs Fixed
// ============================================

/**
 * Decide whether to use ATR or fixed sizing
 * @param {number} totalCapital - Current capital
 * @param {boolean} atrAvailable - Is ATR data available
 * @returns {Object} Sizing method recommendation
 */
export function getSizingMethod(totalCapital, atrAvailable = true) {
  if (!atrAvailable) {
    return {
      method: 'FIXED_BULLETS',
      reason: 'ATR data not available',
      useATR: false,
      defaultStopPercent: DEFAULT_PERCENT * 100
    };
  }
  
  if (totalCapital < 500) {
    return {
      method: 'FIXED_BULLETS',
      reason: 'Small capital - simpler approach',
      useATR: false,
      defaultStopPercent: DEFAULT_PERCENT * 100
    };
  }
  
  if (totalCapital < 2000) {
    return {
      method: 'ATR_WITH_CAPS',
      reason: 'Medium capital - ATR with bullet caps',
      useATR: true,
      capMultiplier: 1.5
    };
  }
  
  return {
    method: 'FULL_ATR',
    reason: 'Large capital - full ATR sizing',
    useATR: true,
    capMultiplier: 2.0
  };
}

export default {
  calculateATRPositionSize,
  validatePositionSize,
  calculateATRStop,
  getSizingMethod
};
```

---

## 🎯 Usage Examples

```javascript
import { 
  calculateATRPositionSize, 
  calculateATRStop,
  getSizingMethod 
} from './utils/atrPositionSizing.js';

// Example 1: Calm market (low ATR)
const calm = calculateATRPositionSize(80, 50000, 500);
console.log(calm);
// {
//   positionSize: 40.00,     // Larger position
//   stopPercent: 2.0,        // Tight stop (min bound)
//   riskAmount: 0.80         // 1% of $80
// }

// Example 2: Volatile market (high ATR)
const volatile = calculateATRPositionSize(80, 50000, 2500);
console.log(volatile);
// {
//   positionSize: 10.00,     // Smaller position
//   stopPercent: 8.0,        // Wide stop (max bound)
//   riskAmount: 0.80         // Still 1% of $80
// }

// Example 3: Calculate just the stop
const stop = calculateATRStop(3200, 100);
console.log(stop);
// { stopPrice: 3080, stopPercent: 6.25 }

// Example 4: Check which method to use
const method = getSizingMethod(80, true);
console.log(method.method); // 'FIXED_BULLETS' for small capital
```

---

## 📊 ATR Impact Reference

| ATR (% of price) | Stop % | Position Size ($80 capital) |
|------------------|--------|----------------------------|
| 1% (calm) | 2% (min) | $40.00 |
| 3% (normal) | 6% | $13.33 |
| 5% (volatile) | 8% (max) | $10.00 |

**Key insight:** Risk amount is ALWAYS $0.80 (1% of $80) - only position size changes!

---

## 📖 Next Step

After completing this file → [06_integration.md](./06_integration.md)
