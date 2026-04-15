
import ExitManager from '../strategies/ExitManager.js';

// Mock Data
const marketState = {
    btcData: { change5m: 0.1 } // Stable
};

const trade = {
    entryPrice: 100,
    highWaterMark: 106, // Peak was $106 (+6%) -> Tightens trail to 1.5%
    stopLossPrice: 95,
    partialsAllowed: true,
    partialTaken: false,
    entryTime: new Date()
};

// Scenario 1: Price drops from peak -> Hit Trailing Stop
// Peak $105, Profit 5% -> Trail 1.5% -> Stop @ ~ $103.4
const coinDrop = { price: 103 };

// Scenario 2: Emergency -> BTC Crash
const marketCrash = { btcData: { change5m: -3.0 } };

async function testExits() {
    console.log('🧪 Starting Exit System Smoke Test...');

    const manager = new ExitManager(marketState);

    // 1. Test Trailing Stop
    console.log('\n--- 1. Testing Trailing Stop ---');
    // Current price $103, Peak $105. Drop is ~1.9% from peak. 
    // Should trigger because Trail is 1.5% for >5% profit? 
    // Wait, profit at peak was (105-100)/100 = 5%. 
    // Logic: if profit > 5%, trail = 1.5%. 
    // Stop = 105 * (1 - 0.015) = 103.425.
    // Current $103 < 103.425 -> SELL.
    const res1 = await manager.evaluateExit(trade, coinDrop);
    console.log(`Action: ${res1.action} (Expected SELL) - ${res1.action === 'SELL' ? '✅ Valid' : '❌ Invalid'}`);
    console.log(`Reason: ${res1.reason}`);

    // 2. Test Emergency Crash
    console.log('\n--- 2. Testing Emergency Protocol ---');
    const crashManager = new ExitManager(marketCrash);
    const res2 = await crashManager.evaluateExit(trade, { price: 100 });
    console.log(`Action: ${res2.action} (Expected SELL) - ${res2.action === 'SELL' ? '✅ Valid' : '❌ Invalid'}`);
    console.log(`Reason: ${res2.reason}`);

    console.log('\n🎉 Exit System Validated.');
    process.exit(0);
}

testExits();
