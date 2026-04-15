# Component: Entry System Integration
**Path:** `src/entry_integration.js`

## Purpose
Demonstrates how to wire the indicators, strategies, and scoring engine together into a cohesive entry pipeline. Includes a test suite for verification.

## Integration Logic

```javascript
// src/entry_integration.js

const indicators = require('./utils/indicators');
const ScoringEngine = require('./engine/ScoringEngine');
const marketState = { regime: 'bull', fearGreedIndex: 20 }; // Mock state

async function runEntryPipeline(symbol, candles) {
  console.log(`🚀 Running Entry Pipeline for ${symbol}...`);

  // 1. Calculate Indicators
  const TA = {
    rsi1h: indicators.calculateRSI(candles['1h'], 14),
    rsi4h: indicators.calculateRSI(candles['4h'], 14),
    rsiDaily: indicators.calculateRSI(candles['1d'], 14),
    bollinger: indicators.calculateBollinger(candles['4h']),
    vwap: indicators.calculateVWAP(candles['1h']),
    sma200: indicators.calculateSMA(candles['4h'], 200)
  };

  // Mock coin object expected by strategies
  const coin = {
    symbol,
    price: candles['1h'][candles['1h'].length - 1][4], // Close of last candle
    volume24h: 50000000, // Mock
    volumeAvg30d: 20000000, // Mock
    indicators: TA,
    candlesDaily: [...candles['1d']] // Pass for support/resistance
  };

  // 2. Score Opportunity
  const engine = new ScoringEngine(marketState);
  const result = await engine.calculateScore(coin);

  // 3. Output Result
  console.log(`\n📊 FINAL SCORE: ${result.totalScore}/100`);
  console.log(`🎯 ACTION: ${result.action} (Threshold: ${result.threshold})`);
  
  console.log('\n🔍 Breakdown:');
  console.table(result.breakdown);

  console.log('\n📢 Signals:');
  result.signals.forEach(s => console.log(` - ${s}`));

  return result;
}

// Mock Data Loader (for testing without API)
function generateMockCandles(count, trend = 'up') {
  const candles = [];
  let price = 100;
  for (let i = 0; i < count; i++) {
    const move = trend === 'up' ? Math.random() * 2 : Math.random() * -2;
    const open = price;
    const close = price + move;
    const high = Math.max(open, close) + Math.random();
    const low = Math.min(open, close) - Math.random();
    const volume = Math.random() * 1000;
    candles.push([Date.now(), open, high, low, close, volume]);
    price = close;
  }
  return candles;
}

// Run Test
const mockCandles = {
  '1h': generateMockCandles(100, 'down'), // Simulate dip
  '4h': generateMockCandles(100, 'down'),
  '1d': generateMockCandles(100, 'up')
};

runEntryPipeline('BTCUSDT', mockCandles);
```

## Verification Plan

### 1. Unit Tests
Create `test/entry_system_test.js`:
- **Test 1**: Perfect Setup. Create mock data where RSI=25, Price < Lower Band, Volume=2x. Assert Score > 80.
- **Test 2**: Worst Case. Create mock data where RSI=80, Price > Upper Band. Assert Score < 20.
- **Test 3**: Regime Check. Set marketState to 'bear', ensure threshold rises to 75.

### 2. Manual Verification
Run the integration script `node src/entry_integration.js` and verify the console output matches expected scoring logic.
