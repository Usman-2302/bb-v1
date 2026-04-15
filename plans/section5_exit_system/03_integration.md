# Component: Exit System Integration
**Path:** `src/exit_integration.js`

## Purpose
Simulates a trade lifecycle (Entry -> Profit -> Pullback -> Exit) to verify the exit manager triggers at the right price.

## Logic

```javascript
// src/exit_integration.js

const ExitManager = require('./strategies/ExitManager');

// Mock Data
const trade = {
  symbol: 'SOLUSDT',
  entryPrice: 100,
  quantity: 1,
  partialsAllowed: true,
  partialTaken: false,
  highWaterMark: 100
};

const marketState = { btcData: { change5m: 0.5 } };
const manager = new ExitManager(marketState);

async function runScenario() {
  console.log('🚪 Testing Exit System...');

  // Step 1: Emerging Profit
  console.log('\nStep 1: Price moves to $103 (+3%)');
  let result = await manager.evaluateExit(trade, { 
    price: 103, 
    indicators: { atr: 2 } 
  });
  console.log(`Action: ${result.action} (${result.reason})`);
  // Expected: PARTIAL (Hit 2.5% target)
  
  if (result.action === 'PARTIAL') {
    trade.partialTaken = true; // Simulating execution
    trade.highWaterMark = 103;
  }

  // Step 2: Rally Continues
  console.log('\nStep 2: Price moves to $110 (+10%)');
  result = await manager.evaluateExit(trade, { 
    price: 110, 
    indicators: { atr: 2 } 
  });
  console.log(`Action: ${result.action}`); 
  // Expected: HOLD (Trailing stop moves up)
  trade.highWaterMark = 110;

  // Step 3: Small Pullback
  console.log('\nStep 3: Pullback to $108');
  // Trailing stop calculation:
  // High: 110
  // Profit > 10% -> Multiplier = 3.0
  // ATR = 2
  // Stop = 110 - (2 * 3.0) = 110 - 6 = 104
  
  result = await manager.evaluateExit(trade, { 
    price: 108, 
    indicators: { atr: 2 } 
  });
  console.log(`Action: ${result.action}`); 
  // Expected: HOLD (Price 108 > Stop 104)

  // Step 4: Big Crash
  console.log('\nStep 4: Crash to $103');
  result = await manager.evaluateExit(trade, { 
    price: 103, 
    indicators: { atr: 2 } 
  });
  console.log(`Action: ${result.action} (${result.reason})`);
  // Expected: SELL (Price 103 < Stop 104)

  console.log('\n✅ Scenario Complete');
}

runScenario();
```

## Verification
Run `node src/exit_integration.js`.
Output should show:
1. PARTIAL at $103
2. HOLD at $110
3. HOLD at $108
4. SELL at $103 (Reason: Trailing Stop)
