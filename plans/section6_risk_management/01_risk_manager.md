# Component: Master Risk Manager
**Path:** `src/risk/RiskManager.js`

## Purpose
The single source of truth for "Is this trade safe?". It aggregates all 11 layers of protection into a simple Yes/No decision.

## Logic
```javascript
// src/risk/RiskManager.js

const HeatManager = require('./HeatManager');
const CooldownManager = require('./CooldownManager');
const TimeManager = require('./TimeManager');

class RiskManager {
  constructor(portfolioState, marketState) {
    this.portfolio = portfolioState;
    this.market = marketState;
    
    this.heatManager = new HeatManager(portfolioState);
    this.cooldownManager = new CooldownManager();
    this.timeManager = new TimeManager();
  }

  /**
   * Evaluate if a potential entry is safe
   * @param {Object} candidateCoin
   * @returns {Object} { approved: boolean, adjustments: Object }
   */
  async evaluateEntryRisk(candidateCoin) {
    // Layer 1: Check Cooldown
    if (this.cooldownManager.isCoolingDown(candidateCoin.symbol)) {
      return { approved: false, reason: 'Coin in cooldown' };
    }

    // Layer 2: Check Time/Events
    if (this.timeManager.isHighRiskTime()) {
      return { approved: false, reason: 'High risk trading hours' };
    }

    // Layer 3: Check Portfolio Heat
    const heatCheck = this.heatManager.checkHeat(candidateCoin.currentPrice);
    if (!heatCheck.passed) {
      return { approved: false, reason: heatCheck.reason };
    }

    // Layer 4: Check Correlation
    const correlationCheck = this.heatManager.checkCorrelation(candidateCoin.symbol);
    if (!correlationCheck.passed) {
      return { approved: false, reason: correlationCheck.reason };
    }

    // Layer 5: Daily Loss Cap
    if (this.portfolio.dailyLoss >= 0.02) {
      return { approved: false, reason: 'Daily loss limit hit' };
    }

    // All checks passed -> Calculate Sizing Adjustments
    const sizeMultiplier = this.calculateSizeMultiplier();

    return { 
      approved: true, 
      adjustments: { 
        sizeMultiplier,
        stopLossPercent: this.calculateDynamicStop(candidateCoin)
      } 
    };
  }

  calculateSizeMultiplier() {
    let multiplier = 1.0;
    
    // Reduce size in volatile markets
    if (this.market.regime === 'volatile') multiplier *= 0.6;
    
    // Reduce size on weekends
    if (this.timeManager.isWeekend()) multiplier *= 0.7;
    
    return multiplier;
  }

  calculateDynamicStop(coin) {
    const atr = coin.indicators.atr;
    const price = coin.currentPrice;
    
    // Standard: 2x ATR
    let stopPercent = (atr * 2) / price;
    
    // Hard Bounds: Min 2%, Max 8%
    if (stopPercent < 0.02) stopPercent = 0.02;
    if (stopPercent > 0.08) stopPercent = 0.08;
    
    return stopPercent;
  }
}

module.exports = RiskManager;
```
