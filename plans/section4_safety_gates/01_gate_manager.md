# Component: Safety Gate Manager
**Path:** `src/risk/SafetyGateManager.js`

## Purpose
The central authority that runs all 12 checks. It must be fast, fail-safe, and log exactly *why* a trade was rejected.

## Implementation Details

```javascript
// src/risk/SafetyGateManager.js

const gates = require('./gates'); // Folder containing individual gate logic
const Logger = require('../utils/logger');

class SafetyGateManager {
  constructor(marketState, portfolioState) {
    this.marketState = marketState;
    this.portfolioState = portfolioState;
  }

  /**
   * Run all 12 safety gates
   * @param {Object} coin - The candidate coin
   * @param {number} score - The entry score
   * @returns {Object} result - { passed: boolean, reasoning: string[] }
   */
  async checkAllGates(coin, score) {
    const checks = [
      // 1. HARD GATE: EMA Trend
      () => gates.checkTrend(coin),
      
      // 2. Resource Gates
      () => gates.checkBullets(this.portfolioState),
      () => gates.checkHeat(this.portfolioState, coin.price),
      () => gates.checkDailyLoss(this.portfolioState),

      // 3. Asset Specific
      () => gates.checkDuplicates(this.portfolioState, coin.symbol),
      () => gates.checkCooldown(coin.symbol),
      () => gates.checkCorrelation(this.portfolioState, coin.symbol),
      
      // 4. Market Environment
      () => gates.checkBTCStability(this.marketState.btcData),
      () => gates.checkMarketRegime(this.marketState.regime, score),
      () => gates.checkTimeRisk(),
      () => gates.checkEventRisk(),
      
      // 5. Execution
      () => gates.checkSlippage(coin.orderBook)
    ];

    const log = [];
    
    // Execute sequentially for fail-fast efficiency
    for (const check of checks) {
      const result = await check();
      
      if (!result.passed) {
        Logger.warn(`⛔ Safety Gate Blocked: ${result.reason}`);
        return { 
          passed: false, 
          failedGate: result.gate, 
          reason: result.reason 
        };
      }
      
      if (result.warning) log.push(`⚠️ ${result.warning}`);
    }

    // All passed
    return { 
      passed: true, 
      warnings: log,
      reason: 'All 12 Safety Gates Passed'
    };
  }
}

module.exports = SafetyGateManager;
```

## Testing Protocol
1. **Trend Gate:** Pass a coin below EMA200. Expect `passed: false`.
2. **Heat Gate:** Simulate portfolio heat at 8.1%. Expect `passed: false`.
3. **Cooldown Gate:** Add symbol to cooldown list. Expect `passed: false`.
4. **Happy Path:** Coin above EMA, low heat, stable market. Expect `passed: true`.
