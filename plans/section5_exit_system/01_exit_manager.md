# Component: Exit Decision Manager
**Path:** `src/strategies/ExitManager.js`

## Purpose
Loops through all open trades and decides: **HOLD**, **PARTIAL**, or **CLOSE**.

## Logic

```javascript
// src/strategies/ExitManager.js

const TrailingStop = require('./exits/TrailingStop');
const HardStops = require('./exits/HardStops');
const Emergency = require('./exits/Emergency');

class ExitManager {
  constructor(marketState) {
    this.marketState = marketState;
  }

  /**
   * Evaluate a single trade for exit conditions
   * @param {Object} trade - The open trade document
   * @param {Object} currentCoinData - Real-time price/indicators
   */
  async evaluateExit(trade, currentCoinData) {
    const context = { trade, coin: currentCoinData, market: this.marketState };

    // PRIORITY 1: Emergency Protocols (Tier 4)
    // FASTEST check. If BTC crashes, dump immediately.
    const emergency = Emergency.check(context);
    if (emergency.action === 'SELL') {
      return { action: 'SELL', reason: `EMERGENCY: ${emergency.reason}` };
    }

    // PRIORITY 2: Hard Stops (Tier 3)
    // Did we hit stop loss or time limit?
    const hardStop = HardStops.check(context);
    if (hardStop.action === 'SELL') {
      return { action: 'SELL', reason: `HARD STOP: ${hardStop.reason}` };
    }

    // PRIORITY 3: Trailing Stops (Tier 2)
    // Are we locking in profits?
    const trailing = await TrailingStop.check(context);
    if (trailing.action === 'SELL') {
      return { action: 'SELL', reason: `TRAILING STOP: ${trailing.reason}` };
    }

    // PRIORITY 4: Partial Exits (Tier 1)
    // Should we sell 30%?
    const partial = this.checkPartialExit(context);
    if (partial.action === 'PARTIAL_SELL') {
      return { 
        action: 'PARTIAL', 
        amount: partial.amount, 
        reason: 'Target 1 Hit' 
      };
    }

    return { action: 'HOLD', reason: 'No exit conditions met' };
  }

  checkPartialExit(ctx) {
    const { trade, coin } = ctx;
    
    // Only if allowed for this position size
    if (!trade.partialsAllowed || trade.partialTaken) return { action: 'HOLD' };

    const profit = (coin.price - trade.entryPrice) / trade.entryPrice;
    const standardTarget = 0.025; // 2.5%

    if (profit >= standardTarget) {
      return { action: 'PARTIAL_SELL', amount: 0.3 }; // Sell 30%
    }
    
    return { action: 'HOLD' };
  }
}

module.exports = ExitManager;
```

## Testing Protocol
1. **Emergency:** Simulate BTC drop > 2%. Expect `SELL`.
2. **Stop Loss:** Simulate price below stop. Expect `SELL`.
3. **Trailing:** Simulate price up 5% then down 1%. Expect `HOLD` (too small drop).
4. **Trailing Hit:** Simulate price up 5% then down 2.5%. Expect `SELL`.
