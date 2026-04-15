# Implement: BulletManager Class

**File to create:** `src/risk/BulletManager.js`  
**Time estimate:** 45 minutes  
**Depends on:** `config/bulletConfig.js`, MongoDB Trade model

---

## 📋 What This File Does

The **main class** that orchestrates all bullet logic:
- Calculates optimal bullet count and size
- Manages active bullet limits by regime
- Determines exit strategies
- Validates new positions

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview BulletManager - Core position sizing and allocation
 * 
 * Handles:
 * - Dynamic bullet calculation based on capital
 * - Regime-based active bullet limits
 * - Exit strategy determination (partial vs full)
 * - Pre-trade validation
 */

import { BULLET_CONFIG } from '../../config/bulletConfig.js';
import Trade from '../models/Trade.js';
import { info, debug } from '../services/LoggerService.js';

export class BulletManager {
  /**
   * Create a BulletManager instance
   * @param {number} totalCapital - Current total capital in USD
   * @param {string} marketRegime - Current market regime (bull/bear/sideways/volatile)
   */
  constructor(totalCapital, marketRegime = 'bull') {
    this.totalCapital = totalCapital;
    this.marketRegime = marketRegime;
    this.config = this._calculateConfiguration();
    
    debug('BulletManager initialized', {
      capital: totalCapital,
      regime: marketRegime,
      bullets: this.config.totalBullets
    });
  }
  
  // ============================================
  // PRIVATE: Calculate bullet configuration
  // ============================================
  
  _calculateConfiguration() {
    const {
      MINIMUM_ORDER,
      SAFETY_BUFFER,
      MIN_BULLETS,
      MAX_BULLETS,
      TARGET_PERCENT
    } = BULLET_CONFIG;
    
    // Calculate ideal bullet size (6% of capital)
    let idealSize = this.totalCapital * TARGET_PERCENT;
    
    // Ensure above exchange minimum with safety buffer
    const minSafeSize = MINIMUM_ORDER * SAFETY_BUFFER;
    if (idealSize < minSafeSize) {
      idealSize = minSafeSize;
    }
    
    // Calculate bullet count
    let count = Math.floor(this.totalCapital / idealSize);
    
    // Apply min/max constraints
    count = Math.max(MIN_BULLETS, Math.min(MAX_BULLETS, count));
    
    // Recalculate actual size based on count
    const actualSize = this.totalCapital / count;
    
    // Calculate risk metrics
    const riskPerBullet = actualSize * BULLET_CONFIG.STOP_LOSS.DEFAULT_PERCENT;
    const riskPercent = (riskPerBullet / this.totalCapital) * 100;
    
    return {
      totalBullets: count,
      activeBullets: count - BULLET_CONFIG.RESERVE_BULLETS,
      bulletSize: Number(actualSize.toFixed(2)),
      percentPerBullet: Number(((actualSize / this.totalCapital) * 100).toFixed(1)),
      riskPerBullet: Number(riskPerBullet.toFixed(2)),
      riskPercent: Number(riskPercent.toFixed(2))
    };
  }
  
  // ============================================
  // PUBLIC: Get max active bullets for current regime
  // ============================================
  
  /**
   * Calculate maximum active bullets based on market regime
   * @returns {number} Max bullets that can be active
   */
  getMaxActiveBullets() {
    const baseCap = this.config.activeBullets;
    
    // Hard cap: Never more than 8 regardless of total
    const absoluteMax = Math.min(baseCap, BULLET_CONFIG.MAX_CONCURRENT);
    
    // Apply regime multiplier
    const multiplier = BULLET_CONFIG.REGIME_MULTIPLIERS[this.marketRegime] || 1.0;
    
    // Always allow at least 2 active
    return Math.max(2, Math.floor(absoluteMax * multiplier));
  }
  
  // ============================================
  // PUBLIC: Check if new position can be opened
  // ============================================
  
  /**
   * Check if a new trade can be opened
   * @returns {Promise<Object>} { allowed, available, bulletSize, reason }
   */
  async canOpenNewPosition() {
    const maxActive = this.getMaxActiveBullets();
    
    // Query database for open trades
    const openCount = await Trade.countDocuments({ status: 'OPEN' });
    
    if (openCount >= maxActive) {
      return {
        allowed: false,
        reason: `Bullet limit reached: ${openCount}/${maxActive} active (${this.marketRegime} regime)`,
        current: openCount,
        max: maxActive
      };
    }
    
    return {
      allowed: true,
      available: maxActive - openCount,
      bulletSize: this.config.bulletSize,
      current: openCount,
      max: maxActive
    };
  }
  
  // ============================================
  // PUBLIC: Determine exit strategy for position
  // ============================================
  
  /**
   * Get appropriate exit strategy based on position size
   * @param {number} positionValue - Current position value in USD
   * @returns {Object} Exit strategy details
   */
  getExitStrategy(positionValue) {
    const { PARTIAL_EXIT_THRESHOLD, PARTIAL_EXIT_PERCENT } = BULLET_CONFIG;
    const partialSize = positionValue * PARTIAL_EXIT_PERCENT;
    
    // Check if partial exit meets exchange minimum
    if (partialSize < BULLET_CONFIG.MINIMUM_ORDER) {
      return {
        strategy: 'FULL_POSITION',
        description: 'Exit 100% using trailing stop',
        reason: `Position too small for partials (30% = $${partialSize.toFixed(2)} < $10)`,
        usePartials: false,
        partialPercent: 0
      };
    }
    
    return {
      strategy: 'PARTIAL_EXITS',
      description: 'Sell 30% at target, trail remaining 70%',
      partialPercent: PARTIAL_EXIT_PERCENT * 100,
      partialAmount: Number(partialSize.toFixed(2)),
      usePartials: true
    };
  }
  
  // ============================================
  // PUBLIC: Get minimum profit target
  // ============================================
  
  /**
   * Get minimum profit target based on capital size
   * @returns {Object} { percent, reason }
   */
  getMinimumProfitTarget() {
    const { PROFIT_TARGETS } = BULLET_CONFIG;
    
    if (this.totalCapital < PROFIT_TARGETS.SMALL.maxCapital) {
      return {
        percent: PROFIT_TARGETS.SMALL.minProfitPercent,
        reason: PROFIT_TARGETS.SMALL.reason
      };
    }
    
    if (this.totalCapital < PROFIT_TARGETS.MEDIUM.maxCapital) {
      return {
        percent: PROFIT_TARGETS.MEDIUM.minProfitPercent,
        reason: PROFIT_TARGETS.MEDIUM.reason
      };
    }
    
    return {
      percent: PROFIT_TARGETS.LARGE.minProfitPercent,
      reason: PROFIT_TARGETS.LARGE.reason
    };
  }
  
  // ============================================
  // PUBLIC: Get complete summary
  // ============================================
  
  /**
   * Get complete bullet manager status
   * @returns {Object} Full summary of bullet state
   */
  getSummary() {
    return {
      capital: this.totalCapital,
      regime: this.marketRegime,
      
      bullets: {
        total: this.config.totalBullets,
        active: this.config.activeBullets,
        maxConcurrent: this.getMaxActiveBullets(),
        size: this.config.bulletSize,
        percentEach: this.config.percentPerBullet
      },
      
      risk: {
        perBullet: this.config.riskPerBullet,
        percentPerBullet: this.config.riskPercent,
        maxPortfolioHeat: Number((this.totalCapital * 0.08).toFixed(2))
      },
      
      profitTarget: this.getMinimumProfitTarget(),
      exitStrategy: this.getExitStrategy(this.config.bulletSize)
    };
  }
  
  // ============================================
  // PUBLIC: Update regime (for dynamic adjustment)
  // ============================================
  
  /**
   * Update market regime and recalculate limits
   * @param {string} newRegime - New market regime
   */
  setRegime(newRegime) {
    if (BULLET_CONFIG.REGIME_MULTIPLIERS[newRegime] !== undefined) {
      this.marketRegime = newRegime;
      info('Regime updated', {
        newRegime,
        maxActive: this.getMaxActiveBullets()
      });
    }
  }
}

export default BulletManager;
```

---

## 🎯 Usage Examples

```javascript
import BulletManager from './risk/BulletManager.js';

// Initialize for $80 capital in bull market
const manager = new BulletManager(80, 'bull');

// Get summary
console.log(manager.getSummary());
/*
{
  capital: 80,
  regime: 'bull',
  bullets: { total: 7, active: 6, maxConcurrent: 6, size: 11.43, percentEach: 14.3 },
  risk: { perBullet: 0.74, percentPerBullet: 0.93, maxPortfolioHeat: 6.40 },
  profitTarget: { percent: 2.5, reason: 'Small account...' },
  exitStrategy: { strategy: 'FULL_POSITION', usePartials: false }
}
*/

// Check if can open new trade
const check = await manager.canOpenNewPosition();
if (check.allowed) {
  console.log(`Can open trade with $${check.bulletSize}`);
} else {
  console.log(`Blocked: ${check.reason}`);
}

// Bear market adjustment
manager.setRegime('bear');
console.log('Max active in bear:', manager.getMaxActiveBullets()); // 2-3
```

---

## 🧪 Test Cases

```javascript
// tests/unit/bulletManager.test.js

describe('BulletManager', () => {
  test('$80 capital should have 7 bullets', () => {
    const manager = new BulletManager(80, 'bull');
    expect(manager.config.totalBullets).toBe(7);
    expect(manager.config.bulletSize).toBeCloseTo(11.43, 1);
  });
  
  test('$500 capital should have 18 bullets', () => {
    const manager = new BulletManager(500, 'bull');
    expect(manager.config.totalBullets).toBe(18);
  });
  
  test('bear market should reduce max active to 40%', () => {
    const manager = new BulletManager(1000, 'bear');
    expect(manager.getMaxActiveBullets()).toBe(3); // 8 × 0.4 = 3.2 → 3
  });
  
  test('small positions should not allow partial exits', () => {
    const manager = new BulletManager(80, 'bull');
    const exit = manager.getExitStrategy(11.43);
    expect(exit.usePartials).toBe(false);
  });
  
  test('large positions should allow partial exits', () => {
    const manager = new BulletManager(500, 'bull');
    const exit = manager.getExitStrategy(50);
    expect(exit.usePartials).toBe(true);
  });
});
```

Run tests: `npm test tests/unit/bulletManager.test.js`

---

## 📖 Next Step

After completing this file → [03_small_account.md](./03_small_account.md)
