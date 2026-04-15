# Component: Safety Integration Tests
**Path:** `src/risk/gates_integration.js`

## Purpose
Simulates various dangerous market conditions to ensure the gates successfully BLOCK trades.

## Logic

```javascript
// src/risk/gates_integration.js

const SafetyGateManager = require('./SafetyGateManager');

// Mock Data
const badTrendCoin = {
  symbol: 'ETHUSDT',
  price: 3000,
  indicators: { ema200: 3100 }, // Price < EMA
  orderBook: { bids: [], asks: [] }
};

const volatileMarket = {
  regime: 'bull',
  btcData: { change5m: -2.0 } // Crash
};

const fullPortfolio = {
  activePositions: 8,
  maxBullets: 8,
  totalRiskExposure: 100,
  totalCapital: 1000
};

async function runTests() {
  console.log('🛡️ Testing Safety Gates...');
  
  // Test 1: Trend Gate
  console.log('\nTest 1: Downtrend Block');
  const mgr1 = new SafetyGateManager({ regime: 'bull', btcData: {} }, {});
  const res1 = await mgr1.checkAllGates(badTrendCoin, 80);
  console.assert(res1.passed === false, 'Should fail trend gate');
  console.log(`Result: ${res1.reason}`); // Low EMA

  // Test 2: BTC Volatility
  console.log('\nTest 2: BTC Crash Block');
  const mgr2 = new SafetyGateManager(volatileMarket, {});
  const res2 = await mgr2.checkAllGates({ price: 100, indicators: { ema200: 90 } }, 80);
  console.assert(res2.passed === false, 'Should fail BTC gate');
  console.log(`Result: ${res2.reason}`); // High BTC Volatility

  // Test 3: Bullet Limit
  console.log('\nTest 3: Max Bullets Block');
  const mgr3 = new SafetyGateManager({ regime: 'bull', btcData: {} }, fullPortfolio);
  const res3 = await mgr3.checkAllGates({ price: 100, indicators: { ema200: 90 } }, 80);
  console.assert(res3.passed === false, 'Should fail bullet limits');
  console.log(`Result: ${res3.reason}`); // Bullets full

  console.log('\n✅ All Tests Completed');
}

runTests();
```

## Verification
Run `node src/risk/gates_integration.js`.
Output should show 3 failed checks with correct reasons:
1. "Price (3000) below EMA200 (3100)"
2. "BTC volatile (-2%)"
3. "All 8 bullets active"
