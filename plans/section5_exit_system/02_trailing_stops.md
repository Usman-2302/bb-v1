# Component: Trailing Stop Logic
**Path:** `src/strategies/exits/TrailingStop.js`

## Purpose
Manages dynamic trailing stops that adapt to market volatility (using ATR) rather than fixed percentages.

## Logic

```javascript
// src/strategies/exits/TrailingStop.js

class TrailingStop {
  /**
   * Check if trailing stop conditions are met
   * @param {Object} ctx - { trade, coin }
   */
  static async check(ctx) {
    const { trade, coin } = ctx;
    const currentPrice = coin.price;
    
    // 1. Initialize High Water Mark if needed
    if (!trade.highWaterMark || currentPrice > trade.highWaterMark) {
      trade.highWaterMark = currentPrice;
      // In real app, you'd save this to DB here
    }

    // 2. Calculate Dynamic Trail Distance (ATR based)
    // If trade is in massive profit (>10%), give it room (3x ATR)
    // If trade is emerging (>2%), keep it tight (1.5x ATR)
    
    const profitPercent = (currentPrice - trade.entryPrice) / trade.entryPrice;
    let multiplier = 2.0;
    
    if (profitPercent > 0.10) multiplier = 3.0; // Loose trail for runners
    else if (profitPercent > 0.05) multiplier = 2.0; // Standard
    else if (profitPercent > 0.02) multiplier = 1.5; // Tight (protect small gains)
    else return { action: 'HOLD' }; // Minimum profit needed to start trailing

    // Calculate Stop Price
    const atr = coin.indicators.atr || (currentPrice * 0.02); // Fallback estimate
    const trailDistance = atr * multiplier;
    const stopPrice = trade.highWaterMark - trailDistance;

    // 3. Check Signal
    if (currentPrice <= stopPrice) {
      return {
        action: 'SELL',
        reason: `Hit trailing stop at $${stopPrice.toFixed(2)} (High: $${trade.highWaterMark}, ATR: ${multiplier}x)`
      };
    }

    return { 
      action: 'HOLD', 
      info: { stopPrice, highMark: trade.highWaterMark } 
    };
  }
}

module.exports = TrailingStop;
```

## Emergency Logic
**Path:** `src/strategies/exits/Emergency.js`

```javascript
class Emergency {
  static check(ctx) {
    const { coin, markets } = ctx;
    
    // 1. BTC Crash Guard
    // If BTC drops > 2% in 5 mins, exit everything
    if (markets && markets.btcData && markets.btcData.change5m < -2.0) {
      return { 
        action: 'SELL', 
        reason: 'BTC Flash Crash Detected (-2% in 5m)' 
      };
    }

    // 2. Asset Flash Crash
    const drop = (coin.price - coin.open1h) / coin.open1h;
    if (drop < -0.05) { // 5% drop in 1 hour
      return { 
        action: 'SELL', 
        reason: 'Flash crash detected (-5% in 1h)' 
      };
    }

    return { action: 'HOLD' };
  }
}

module.exports = Emergency;
```
