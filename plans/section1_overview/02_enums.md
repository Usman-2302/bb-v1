# Implement: Enums & Types

**File to create:** `config/enums.js`  
**Time estimate:** 10 minutes  
**Depends on:** Nothing

---

## 📋 What This File Does

Defines all enumerated types used throughout the system. This ensures consistency and prevents typos.

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview System enums and type definitions
 * 
 * These are used throughout the codebase for consistent type checking
 */

// ============================================
// SYSTEM ARCHITECTURE LAYERS
// ============================================

export const SYSTEM_LAYER = Object.freeze({
  DATA: 'DATA_LAYER',         // Market data ingestion
  ANALYSIS: 'ANALYSIS_LAYER', // Signal processing
  EXECUTION: 'EXECUTION_LAYER', // Trade execution
  STORAGE: 'STORAGE_LAYER'    // Logging and persistence
});

// ============================================
// TRADE DECISIONS
// ============================================

export const TRADE_DECISION = Object.freeze({
  BUY: 'BUY',       // Enter long position
  SELL: 'SELL',     // Exit position
  WAIT: 'WAIT',     // Not ready yet, check again
  SKIP: 'SKIP'      // Don't trade this coin
});

// ============================================
// TRADE STATUS
// ============================================

export const TRADE_STATUS = Object.freeze({
  PENDING: 'PENDING',       // Order placed, not filled
  OPEN: 'OPEN',             // Position active
  PARTIAL_EXIT: 'PARTIAL',  // Some profit taken
  CLOSED: 'CLOSED',         // Fully exited
  CANCELLED: 'CANCELLED'    // Order cancelled
});

// ============================================
// MARKET REGIME
// ============================================

export const MARKET_REGIME = Object.freeze({
  BULL: 'bull',         // Uptrend - full capacity
  BEAR: 'bear',         // Downtrend - reduce exposure
  SIDEWAYS: 'sideways', // Range-bound - normal capacity
  VOLATILE: 'volatile'  // High volatility - cautious
});

// ============================================
// TRADE GRADES (Quality assessment)
// ============================================

export const TRADE_GRADE = Object.freeze({
  A: 'A_EXCELLENT',  // Score 75+, hit profit target
  B: 'B_GOOD',       // Score 65-74, profitable
  C: 'C_AVERAGE'     // Score 60-64, break even or small loss
});

// ============================================
// EXIT REASONS
// ============================================

export const EXIT_REASON = Object.freeze({
  PROFIT_TARGET: 'PROFIT_TARGET',
  TRAILING_STOP: 'TRAILING_STOP',
  HARD_STOP: 'HARD_STOP',
  TIME_STOP: 'TIME_STOP',
  BTC_GUARD: 'BTC_GUARD',
  EXHAUSTION: 'EXHAUSTION',
  MANUAL: 'MANUAL',
  EMERGENCY: 'EMERGENCY'
});

// ============================================
// SAFETY GATE NAMES
// ============================================

export const SAFETY_GATE = Object.freeze({
  EMA_200: 'EMA_200_GATE',
  TIME_OF_DAY: 'TIME_OF_DAY_GATE',
  BTC_STABILITY: 'BTC_STABILITY_GATE',
  PORTFOLIO_HEAT: 'PORTFOLIO_HEAT_GATE',
  BULLET_AVAILABILITY: 'BULLET_AVAILABILITY_GATE',
  DUPLICATE_POSITION: 'DUPLICATE_POSITION_GATE',
  CORRELATION: 'CORRELATION_GATE',
  MARKET_REGIME: 'MARKET_REGIME_GATE',
  EVENT_RISK: 'EVENT_RISK_GATE',
  SLIPPAGE: 'SLIPPAGE_GATE',
  DAILY_LOSS: 'DAILY_LOSS_GATE',
  COIN_COOLDOWN: 'COIN_COOLDOWN_GATE'
});

// ============================================
// LOG LEVELS
// ============================================

export const LOG_LEVEL = Object.freeze({
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug',
  TRADE: 'trade'  // Custom level for trade logs
});

// ============================================
// FAIL-SAFE ACTIONS
// ============================================

export const FAIL_SAFE_ACTION = Object.freeze({
  PAUSE_TRADING: 'PAUSE_TRADING',
  SKIP_COIN: 'SKIP_COIN',
  WAIT: 'WAIT',
  REDUCE_POSITION: 'REDUCE_POSITION',
  EMERGENCY_EXIT: 'EMERGENCY_EXIT'
});

export default {
  SYSTEM_LAYER,
  TRADE_DECISION,
  TRADE_STATUS,
  MARKET_REGIME,
  TRADE_GRADE,
  EXIT_REASON,
  SAFETY_GATE,
  LOG_LEVEL,
  FAIL_SAFE_ACTION
};
```

---

## 🧪 How to Test

```bash
# Test enums are frozen (should fail to add new properties)
node -e "
import('./config/enums.js').then(m => {
  try {
    m.TRADE_DECISION.INVALID = 'test';
    console.log('ERROR: Object was not frozen!');
  } catch (e) {
    console.log('SUCCESS: Enums are properly frozen');
  }
});
"
```

---

## 📖 Next Step

After completing this file → [03_error_handling.md](./03_error_handling.md)
