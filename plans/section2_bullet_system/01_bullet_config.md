# Implement: Bullet Configuration

**File to create:** `config/bulletConfig.js`  
**Time estimate:** 10 minutes  
**Depends on:** Nothing

---

## 📋 What This File Does

Centralizes ALL bullet-related constants. This is the single source of truth for:
- Exchange limits
- Bullet count ranges
- Position sizing parameters
- Regime multipliers

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview Bullet system configuration constants
 * 
 * These values control position sizing across all capital levels
 * Change with caution - affects entire risk profile!
 */

// ============================================
// EXCHANGE LIMITS
// ============================================

export const EXCHANGE_LIMITS = {
  /** Binance minimum order size in USD */
  MINIMUM_ORDER: 10,
  
  /** Safety buffer above minimum (15%) */
  SAFETY_BUFFER: 1.15,
  
  /** Effective minimum = $11.50 */
  get SAFE_MINIMUM() {
    return this.MINIMUM_ORDER * this.SAFETY_BUFFER;
  }
};

// ============================================
// BULLET COUNTS
// ============================================

export const BULLET_COUNTS = {
  /** Minimum bullets for diversification */
  MIN_BULLETS: 5,
  
  /** Maximum manageable bullets */
  MAX_BULLETS: 20,
  
  /** Never have more than this active at once */
  MAX_CONCURRENT: 8,
  
  /** Always reserve this many for emergencies */
  RESERVE_BULLETS: 1
};

// ============================================
// POSITION SIZING
// ============================================

export const POSITION_SIZING = {
  /** Target % of capital per bullet */
  TARGET_PERCENT: 0.06,
  
  /** Position must be this big for 30% partial to hit $10 min */
  PARTIAL_EXIT_THRESHOLD: 35,
  
  /** Percentage to sell on partial exit */
  PARTIAL_EXIT_PERCENT: 0.30
};

// ============================================
// STOP LOSS BOUNDS
// ============================================

export const STOP_LOSS = {
  /** ATR multiplier for stop distance */
  ATR_MULTIPLIER: 2,
  
  /** Minimum stop % (even in calm markets) */
  MIN_PERCENT: 0.02,
  
  /** Maximum stop % (even in volatile markets) */
  MAX_PERCENT: 0.08,
  
  /** Default if ATR unavailable */
  DEFAULT_PERCENT: 0.065
};

// ============================================
// PROFIT TARGETS BY CAPITAL SIZE
// ============================================

export const PROFIT_TARGETS = {
  SMALL: {
    maxCapital: 500,
    minProfitPercent: 2.5,
    reason: 'Small account - covers fees + meaningful profit'
  },
  MEDIUM: {
    maxCapital: 2000,
    minProfitPercent: 2.0,
    reason: 'Medium account'
  },
  LARGE: {
    maxCapital: Infinity,
    minProfitPercent: 1.5,
    reason: 'Large account - fees negligible'
  }
};

// ============================================
// MARKET REGIME MULTIPLIERS
// ============================================

export const REGIME_MULTIPLIERS = {
  /** Full capacity in bull market */
  bull: 1.0,
  
  /** Full capacity in sideways market */
  sideways: 1.0,
  
  /** 40% capacity in bear market */
  bear: 0.4,
  
  /** 60% capacity in volatile market */
  volatile: 0.6
};

// ============================================
// FEE STRUCTURE
// ============================================

export const FEES = {
  /** Fee per side (0.1% for Binance spot) */
  PER_SIDE: 0.001,
  
  /** Round-trip fee (buy + sell) */
  ROUND_TRIP: 0.002
};

// ============================================
// COMBINED EXPORT
// ============================================

export const BULLET_CONFIG = {
  ...EXCHANGE_LIMITS,
  ...BULLET_COUNTS,
  ...POSITION_SIZING,
  STOP_LOSS,
  PROFIT_TARGETS,
  REGIME_MULTIPLIERS,
  FEES
};

export default BULLET_CONFIG;
```

---

## 🧪 How to Test

```bash
node -e "
import('./config/bulletConfig.js').then(config => {
  console.log('Safe minimum:', config.EXCHANGE_LIMITS.SAFE_MINIMUM);
  console.log('Max concurrent:', config.BULLET_COUNTS.MAX_CONCURRENT);
  console.log('Bear multiplier:', config.REGIME_MULTIPLIERS.bear);
});
"

# Expected output:
# Safe minimum: 11.5
# Max concurrent: 8
# Bear multiplier: 0.4
```

---

## 📖 Next Step

After completing this file → [02_bullet_manager.md](./02_bullet_manager.md)
