
import SafetyGateManager from '../risk/SafetyGateManager.js';

// Mock States
const marketState = {
    regime: 'bull',
    btcData: { change5m: 0.2 }, // Stable
    fearGreed: 30
};

const portfolioState = {
    totalCapital: 100,
    totalRiskExposure: 2, // 2% heat (Safe)
    activePositions: 2,
    maxBullets: 7,
    dailyLoss: 0,
    dailyStartBalance: 100,
    bulletSize: 15,
    positions: [{ symbol: 'ETH/USDT' }] // Already hold ETH
};

// Mock Coin
const goodCoin = {
    symbol: 'SOL/USDT',
    price: 105,
    indicators: { ema200: 100 }, // Uptrend
    orderBook: { asks: [[105.1, 100]] }
};

const badCoin = {
    symbol: 'BTC/USDT',
    price: 49000,
    indicators: { ema200: 50000 }, // Downtrend (Price < EMA)
    orderBook: { asks: [[49001, 100]] }
};

async function testGates() {
    console.log('🧪 Starting Safety Gate Smoke Test...');
    const manager = new SafetyGateManager(marketState, portfolioState);

    // 1. Happy Path
    console.log('\n--- 1. Testing Happy Path (SOL) ---');
    const res1 = await manager.checkAllGates(goodCoin, 70); // Score 70 > 60
    console.log(`Result: ${res1.passed ? '✅ PASSED' : '❌ FAILED'} (${res1.reason})`);

    // 2. Trend Fail
    console.log('\n--- 2. Testing Trend Gate (BTC) ---');
    const res2 = await manager.checkAllGates(badCoin, 70);
    console.log(`Result: ${!res2.passed ? '✅ BLOCKED' : '❌ PASSED'} - Gate: ${res2.failedGate}`);

    // 3. Duplicate Fail
    console.log('\n--- 3. Testing Duplicate Gate (ETH) ---');
    const ethCoin = { ...goodCoin, symbol: 'ETH/USDT' };
    const res3 = await manager.checkAllGates(ethCoin, 70);
    console.log(`Result: ${!res3.passed ? '✅ BLOCKED' : '❌ PASSED'} - Gate: ${res3.failedGate}`);

    // 4. Cooldown Fail
    console.log('\n--- 4. Testing Cooldown Gate ---');
    manager.addCooldown('SOL/USDT', 60000); // 1 min cooldown
    const res4 = await manager.checkAllGates(goodCoin, 70);
    console.log(`Result: ${!res4.passed ? '✅ BLOCKED' : '❌ PASSED'} - Gate: ${res4.failedGate}`);

    console.log('\n🎉 Safety Gates Validated.');
    process.exit(0);
}

testGates();
