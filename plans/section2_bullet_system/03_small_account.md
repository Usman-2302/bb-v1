# Implement: Small Account Manager

**File to create:** `src/risk/SmallAccountManager.js`  
**Time estimate:** 20 minutes  
**Depends on:** `config/bulletConfig.js`

---

## 📋 The Problem This Solves

**Critical Issue:** Binance has a $10 minimum order size.

With $80 capital and 7 bullets:
- Bullet size: **$11.43**
- Planned partial exit: Sell 30% = **$3.43**
- **Problem:** $3.43 < $10 minimum → ORDER REJECTED!

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview SmallAccountManager - Handle exchange minimum restrictions
 * 
 * Problem: Binance requires $10 minimum per order
 * Solution: Detect small positions and disable partial exits
 */

import { BULLET_CONFIG } from '../../config/bulletConfig.js';
import { debug } from '../services/LoggerService.js';

export class SmallAccountManager {
  /**
   * Create SmallAccountManager
   * @param {number} totalCapital - Current capital
   */
  constructor(totalCapital) {
    this.totalCapital = totalCapital;
    this.EXCHANGE_MINIMUM = BULLET_CONFIG.MINIMUM_ORDER;
    this.PARTIAL_EXIT_PERCENT = BULLET_CONFIG.PARTIAL_EXIT_PERCENT;
    
    // Position must be $35+ for 30% = $10.50
    this.PARTIAL_EXIT_THRESHOLD = this.EXCHANGE_MINIMUM / this.PARTIAL_EXIT_PERCENT + 0.5;
  }
  
  // ============================================
  // Check if partial exits are possible
  // ============================================
  
  /**
   * Check if position can use partial exits
   * @param {number} positionValue - Position value in USD
   * @returns {Object} { allowed, mode, reason }
   */
  canUsePartialExits(positionValue) {
    const partialSize = positionValue * this.PARTIAL_EXIT_PERCENT;
    
    if (partialSize < this.EXCHANGE_MINIMUM) {
      return {
        allowed: false,
        mode: 'FULL_POSITION_ONLY',
        reason: `Position $${positionValue.toFixed(2)} too small. ${this.PARTIAL_EXIT_PERCENT * 100}% = $${partialSize.toFixed(2)} < $${this.EXCHANGE_MINIMUM} minimum`,
        partialSize: partialSize
      };
    }
    
    return {
      allowed: true,
      mode: 'PARTIAL_EXITS',
      partialSize: Number(partialSize.toFixed(2))
    };
  }
  
  // ============================================
  // Get appropriate exit strategy
  // ============================================
  
  /**
   * Get exit strategy based on position size
   * @param {number} positionValue - Position value in USD
   * @returns {Object} Exit strategy configuration
   */
  getExitStrategy(positionValue) {
    const check = this.canUsePartialExits(positionValue);
    
    if (!check.allowed) {
      debug('Small account mode: Full position exits only', {
        positionValue,
        reason: check.reason
      });
      
      return {
        strategy: 'TRAILING_STOP_FULL_POSITION',
        description: 'Use trailing stop on 100% of position',
        noPartials: true,
        reason: check.reason,
        
        // Exit rules for full positions
        rules: {
          activateTrailingAt: 2.0,        // % profit to start trailing
          trailingDistance: 1.5,           // % trailing stop distance
          hardStopPercent: 6.5,            // Hard stop loss %
          timeoutHours: 72                 // Max hold time
        }
      };
    }
    
    return {
      strategy: 'PARTIAL_THEN_TRAIL',
      description: 'Sell 30% at target, trail remaining 70%',
      partialAmount: check.partialSize,
      partialPercent: this.PARTIAL_EXIT_PERCENT * 100,
      
      // Exit rules for partial positions
      rules: {
        partialExitAt: 2.5,               // % profit for first partial
        activateTrailingAt: 3.5,          // % profit to start trailing on remainder
        trailingDistance: 1.5,             // % trailing stop distance
        hardStopPercent: 6.5,              // Hard stop loss %
        timeoutHours: 72                   // Max hold time
      }
    };
  }
  
  // ============================================
  // Get account classification
  // ============================================
  
  /**
   * Classify account size for different strategies
   * @returns {Object} Account classification
   */
  getAccountClassification() {
    if (this.totalCapital < 300) {
      return {
        tier: 'SMALL',
        description: 'Most trades will use full position exits',
        partialExitsLikely: false,
        recommendedBulletSize: Math.max(15, this.totalCapital / 5)
      };
    }
    
    if (this.totalCapital < 1000) {
      return {
        tier: 'MEDIUM',
        description: 'Mix of partial and full position exits',
        partialExitsLikely: true,
        recommendedBulletSize: Math.max(30, this.totalCapital / 15)
      };
    }
    
    return {
      tier: 'LARGE',
      description: 'All positions can use partial exits',
      partialExitsLikely: true,
      recommendedBulletSize: this.totalCapital / 20
    };
  }
  
  // ============================================
  // Check minimum position size
  // ============================================
  
  /**
   * Check if a position meets exchange minimum
   * @param {number} positionValue - Proposed position value
   * @returns {Object} { valid, reason }
   */
  isValidPositionSize(positionValue) {
    const safeMinimum = this.EXCHANGE_MINIMUM * BULLET_CONFIG.SAFETY_BUFFER;
    
    if (positionValue < safeMinimum) {
      return {
        valid: false,
        reason: `Position $${positionValue.toFixed(2)} below safe minimum $${safeMinimum.toFixed(2)}`,
        minimum: safeMinimum
      };
    }
    
    return {
      valid: true,
      positionValue: positionValue
    };
  }
}

export default SmallAccountManager;
```

---

## 🎯 Usage Examples

```javascript
import SmallAccountManager from './risk/SmallAccountManager.js';

// Small account
const small = new SmallAccountManager(80);

// Check if can use partial exits on $11.43 position
const check = small.canUsePartialExits(11.43);
console.log(check);
// { allowed: false, mode: 'FULL_POSITION_ONLY', reason: '...' }

// Get exit strategy
const exit = small.getExitStrategy(11.43);
console.log(exit.strategy); // 'TRAILING_STOP_FULL_POSITION'

// Larger position
const exit2 = small.getExitStrategy(50);
console.log(exit2.strategy); // 'PARTIAL_THEN_TRAIL'

// Account classification
console.log(small.getAccountClassification());
// { tier: 'SMALL', description: 'Most trades will use full position exits' }
```

---

## 📊 Exit Rules by Position Size

| Position Value | Partial Exit? | Exit Strategy |
|----------------|---------------|---------------|
| < $35 | ❌ No | Trailing stop on 100% |
| ≥ $35 | ✅ Yes | Sell 30%, trail 70% |

---

## 🧪 Test Cases

```javascript
describe('SmallAccountManager', () => {
  test('$11.43 position should not allow partials', () => {
    const manager = new SmallAccountManager(80);
    const result = manager.canUsePartialExits(11.43);
    expect(result.allowed).toBe(false);
  });
  
  test('$50 position should allow partials', () => {
    const manager = new SmallAccountManager(300);
    const result = manager.canUsePartialExits(50);
    expect(result.allowed).toBe(true);
    expect(result.partialSize).toBeCloseTo(15, 0); // 30% of 50
  });
  
  test('$80 account should be classified as SMALL', () => {
    const manager = new SmallAccountManager(80);
    expect(manager.getAccountClassification().tier).toBe('SMALL');
  });
});
```

---

## 📖 Next Step

After completing this file → [04_fee_calculations.md](./04_fee_calculations.md)
