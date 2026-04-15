# Component: Portfolio Heat & Correlation Manager
**Path:** `src/risk/HeatManager.js`

## Purpose
Prevents "putting all eggs in one basket" by managing:
1. Total Dollar Risk (Heat)
2. Asset Correlation (Clumping)

## Logic

```javascript
// src/risk/HeatManager.js

class HeatManager {
  constructor(portfolioState) {
    this.portfolio = portfolioState;
    this.MAX_HEAT = 0.08; // 8%
  }

  /**
   * Check if adding this trade exceeds portfolio heat limits
   */
  checkHeat(entryPrice) {
    // Estimate Stop Loss (2x ATR or approx 5%)
    const estimatedStopPercent = 0.05; 
    const bulletSize = this.portfolio.bulletSize;
    const riskDollars = bulletSize * estimatedStopPercent;
    
    const newTotalRisk = this.portfolio.totalRiskExposure + riskDollars;
    const newHeat = newTotalRisk / this.portfolio.totalCapital;

    if (newHeat > this.MAX_HEAT) {
      return {
        passed: false,
        reason: `Heat ${newHeat.toFixed(1)}% > Max ${this.MAX_HEAT*100}%`
      };
    }
    
    return { passed: true };
  }

  /**
   * Check if we hold too many correlated assets
   */
  checkCorrelation(symbol) {
    const correlationMap = {
      'ETH': ['BTC', 'OP', 'ARB'],
      'BTC': ['ETH', 'WBTC'],
      'SOL': ['JUP', 'PYTH'],
      // ... expand this list based on 30-day correlation data
    };

    const correlatedAssets = correlationMap[symbol.replace('USDT','')] || ['BTC'];
    
    let conflictCount = 0;
    for (const pos of this.portfolio.openPositions) {
      const posCoin = pos.symbol.replace('USDT','');
      if (correlatedAssets.includes(posCoin)) conflictCount++;
    }

    if (conflictCount >= 3) {
      return {
        passed: false,
        reason: `Too many correlated assets (${conflictCount})`
      };
    }

    return { passed: true };
  }
}

module.exports = HeatManager;
```
