# Implement: Error Handling (Fail-Safe)

**File to create:** `src/utils/errors.js`  
**Time estimate:** 20 minutes  
**Depends on:** `config/enums.js`

---

## 📋 What This File Does

Implements the **"Fail-Safe Defaults"** principle from Section 1:
> "When uncertain, choose the safe option."

Each error type has a `failSafeAction` that tells the system what to do when it occurs.

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview Custom error classes with fail-safe actions
 * 
 * PRINCIPLE: Every error triggers a safe default action
 * - Never guess
 * - Never assume
 * - When in doubt, don't trade
 */

import { FAIL_SAFE_ACTION } from '../../config/enums.js';

// ============================================
// BASE ERROR CLASS
// ============================================

export class BulletBrainError extends Error {
  /**
   * @param {string} message - Error description
   * @param {string} failSafeAction - What to do (from FAIL_SAFE_ACTION enum)
   * @param {string} layer - Which system layer (DATA, ANALYSIS, EXECUTION, STORAGE)
   */
  constructor(message, failSafeAction, layer = 'UNKNOWN') {
    super(message);
    this.name = this.constructor.name;
    this.failSafeAction = failSafeAction;
    this.layer = layer;
    this.timestamp = new Date().toISOString();
  }
  
  toJSON() {
    return {
      name: this.name,
      message: this.message,
      failSafeAction: this.failSafeAction,
      layer: this.layer,
      timestamp: this.timestamp
    };
  }
}

// ============================================
// DATA LAYER ERRORS
// ============================================

/**
 * API connection failed - pause all trading until restored
 */
export class APIConnectionError extends BulletBrainError {
  constructor(message, api = 'unknown') {
    super(message, FAIL_SAFE_ACTION.PAUSE_TRADING, 'DATA_LAYER');
    this.api = api;
  }
}

/**
 * Not enough data to make a decision - skip this coin
 */
export class InsufficientDataError extends BulletBrainError {
  constructor(message, requiredData = null) {
    super(message, FAIL_SAFE_ACTION.SKIP_COIN, 'DATA_LAYER');
    this.requiredData = requiredData;
  }
}

/**
 * WebSocket disconnected - will auto-reconnect
 */
export class WebSocketError extends BulletBrainError {
  constructor(message) {
    super(message, FAIL_SAFE_ACTION.PAUSE_TRADING, 'DATA_LAYER');
  }
}

// ============================================
// ANALYSIS LAYER ERRORS
// ============================================

/**
 * Signal is unclear - wait for better opportunity
 */
export class AmbiguousSignalError extends BulletBrainError {
  constructor(message, score = null) {
    super(message, FAIL_SAFE_ACTION.WAIT, 'ANALYSIS_LAYER');
    this.score = score;
  }
}

/**
 * Indicator calculation failed - skip this coin
 */
export class IndicatorError extends BulletBrainError {
  constructor(message, indicator = null) {
    super(message, FAIL_SAFE_ACTION.SKIP_COIN, 'ANALYSIS_LAYER');
    this.indicator = indicator;
  }
}

// ============================================
// EXECUTION LAYER ERRORS
// ============================================

/**
 * Order placement failed - do not retry automatically
 */
export class OrderExecutionError extends BulletBrainError {
  constructor(message, orderId = null) {
    super(message, FAIL_SAFE_ACTION.WAIT, 'EXECUTION_LAYER');
    this.orderId = orderId;
  }
}

/**
 * Position size too small for exchange - skip trade
 */
export class PositionSizeError extends BulletBrainError {
  constructor(message, size = null, minimum = null) {
    super(message, FAIL_SAFE_ACTION.SKIP_COIN, 'EXECUTION_LAYER');
    this.size = size;
    this.minimum = minimum;
  }
}

/**
 * Slippage too high - reduce position or skip
 */
export class SlippageError extends BulletBrainError {
  constructor(message, expectedPrice = null, actualPrice = null) {
    super(message, FAIL_SAFE_ACTION.REDUCE_POSITION, 'EXECUTION_LAYER');
    this.expectedPrice = expectedPrice;
    this.actualPrice = actualPrice;
  }
}

// ============================================
// RISK MANAGEMENT ERRORS
// ============================================

/**
 * Risk limit exceeded - do not enter trade
 */
export class RiskLimitError extends BulletBrainError {
  constructor(message, currentRisk = null, maxRisk = null) {
    super(message, FAIL_SAFE_ACTION.SKIP_COIN, 'ANALYSIS_LAYER');
    this.currentRisk = currentRisk;
    this.maxRisk = maxRisk;
  }
}

/**
 * Drawdown limit reached - pause trading
 */
export class DrawdownError extends BulletBrainError {
  constructor(message, currentDrawdown = null) {
    super(message, FAIL_SAFE_ACTION.PAUSE_TRADING, 'ANALYSIS_LAYER');
    this.currentDrawdown = currentDrawdown;
  }
}

/**
 * Emergency situation - exit all positions
 */
export class EmergencyError extends BulletBrainError {
  constructor(message, reason = null) {
    super(message, FAIL_SAFE_ACTION.EMERGENCY_EXIT, 'EXECUTION_LAYER');
    this.reason = reason;
  }
}

// ============================================
// ERROR HANDLER UTILITY
// ============================================

/**
 * Handle error based on its fail-safe action
 * @param {BulletBrainError} error 
 * @param {Object} context - Additional context
 * @returns {Object} Action to take
 */
export function handleError(error, context = {}) {
  const action = error.failSafeAction || FAIL_SAFE_ACTION.WAIT;
  
  return {
    shouldContinue: action !== FAIL_SAFE_ACTION.EMERGENCY_EXIT,
    action: action,
    error: error.toJSON(),
    context: context
  };
}

export default {
  BulletBrainError,
  APIConnectionError,
  InsufficientDataError,
  WebSocketError,
  AmbiguousSignalError,
  IndicatorError,
  OrderExecutionError,
  PositionSizeError,
  SlippageError,
  RiskLimitError,
  DrawdownError,
  EmergencyError,
  handleError
};
```

---

## 🎯 Usage Examples

```javascript
// Example 1: API fails during price fetch
try {
  const price = await exchange.fetchPrice('BTCUSDT');
} catch (err) {
  throw new APIConnectionError(
    `Failed to fetch BTC price: ${err.message}`,
    'Binance'
  );
  // System will: PAUSE_TRADING
}

// Example 2: Score too close to threshold
if (score >= 58 && score < 60) {
  throw new AmbiguousSignalError(
    'Score 59 too close to threshold 60',
    score
  );
  // System will: WAIT
}

// Example 3: Not enough candle data
if (candles.length < 14) {
  throw new InsufficientDataError(
    'Need 14 candles for RSI, only have ' + candles.length,
    { required: 14, available: candles.length }
  );
  // System will: SKIP_COIN
}
```

---

## 🧪 How to Test

```javascript
// tests/unit/errors.test.js
import { APIConnectionError, handleError } from '../../src/utils/errors.js';

describe('Error Handling', () => {
  test('APIConnectionError triggers PAUSE_TRADING', () => {
    const error = new APIConnectionError('Test error', 'Binance');
    const result = handleError(error);
    
    expect(result.action).toBe('PAUSE_TRADING');
    expect(result.shouldContinue).toBe(true);
  });
});
```

Run: `npm test tests/unit/errors.test.js`

---

## 📖 Next Step

After completing this file → [04_logger.md](./04_logger.md)
