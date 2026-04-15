# Implement: Core Constants

**File to create:** `config/constants.js`  
**Time estimate:** 15 minutes  
**Depends on:** Nothing (first file!)

---

## 📋 What This File Does

Defines the **sacred values** that enforce the trading philosophy. These values should RARELY change.

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview Core system constants - The foundation of BulletBrain
 * 
 * PHILOSOPHY: These values enforce "Survival Before Profits"
 * WARNING: Changing these values affects the entire risk profile!
 */

// ============================================
// RISK LIMITS (Never exceed these)
// ============================================

export const RISK_LIMITS = {
  /** Maximum risk per single trade (1% = professional standard) */
  MAX_RISK_PER_TRADE: 0.01,
  
  /** Maximum total portfolio exposure (8% = all open positions combined) */
  MAX_PORTFOLIO_HEAT: 0.08,
  
  /** Stop trading if daily loss exceeds this (2%) */
  MAX_DAILY_LOSS: 0.02,
  
  /** Pause system if drawdown exceeds this (20%) */
  MAX_DRAWDOWN: 0.20,
  
  /** Hard stop - account drops this much = stop trading entirely */
  CRITICAL_DRAWDOWN: 0.375  // $80 → $50 threshold
};

// ============================================
// TRADE QUALITY THRESHOLDS
// ============================================

export const TRADE_THRESHOLDS = {
  /** Minimum entry score to place a trade (out of 100) */
  MIN_ENTRY_SCORE: 60,
  
  /** Pause if win rate drops below this for 30 days */
  MIN_WIN_RATE_PAUSE: 0.45,
  
  /** Target win rate for healthy performance */
  TARGET_WIN_RATE: 0.56
};

// ============================================
// CAPITAL LIMITS
// ============================================

export const CAPITAL_LIMITS = {
  /** Minimum capital to run the system */
  MIN_CAPITAL: 80,
  
  /** System tested up to this amount */
  MAX_TESTED_CAPITAL: 10000,
  
  /** Success: Stay above 87.5% of initial */
  TIER1_SUCCESS_PERCENT: 0.875,
  
  /** Critical: Stop at 62.5% of initial ($80 → $50) */
  STOP_TRADING_PERCENT: 0.625
};

// ============================================
// TIME CONSTANTS
// ============================================

export const TIME_CONSTANTS = {
  /** Cooldown after stop loss hit (4 hours) */
  COIN_COOLDOWN_MS: 4 * 60 * 60 * 1000,
  
  /** How often to scan for opportunities (15 min) */
  SCAN_INTERVAL_MS: 15 * 60 * 1000,
  
  /** How often to check open positions (5 sec) */
  POSITION_CHECK_MS: 5 * 1000,
  
  /** How often to update market regime (1 hour) */
  REGIME_UPDATE_MS: 60 * 60 * 1000
};

// ============================================
// EXCHANGE CONSTANTS
// ============================================

export const EXCHANGE_CONSTANTS = {
  /** Binance minimum order size in USD */
  MIN_ORDER_SIZE: 10,
  
  /** Safety buffer above minimum (15%) */
  MIN_ORDER_BUFFER: 1.15,
  
  /** Trading fee per side (0.1%) */
  FEE_PER_SIDE: 0.001,
  
  /** Total round-trip fee (buy + sell) */
  TOTAL_FEE: 0.002
};

// ============================================
// COMBINED EXPORT
// ============================================

export const CORE_CONSTANTS = {
  ...RISK_LIMITS,
  ...TRADE_THRESHOLDS,
  ...CAPITAL_LIMITS,
  ...TIME_CONSTANTS,
  ...EXCHANGE_CONSTANTS
};

export default CORE_CONSTANTS;
```

---

## 🧪 How to Test

After creating the file, run:

```bash
# Test that the file exports correctly
node -e "import('./config/constants.js').then(c => console.log('MAX_RISK_PER_TRADE:', c.RISK_LIMITS.MAX_RISK_PER_TRADE))"

# Expected output:
# MAX_RISK_PER_TRADE: 0.01
```

---

## 📖 Next Step

After completing this file → [02_enums.md](./02_enums.md)
