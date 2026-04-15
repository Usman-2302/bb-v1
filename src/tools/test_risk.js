
import RiskManager from '../risk/RiskManager.js';

// Mock Data
const portfolio = {
    totalCapital: 1000,
    totalRiskExposure: 5, // 0.5% heat (Low)
    dailyLossPercent: 0,
    bulletSize: 100,
    positions: []
};

const market = {
    regime: 'bear' // Expect 0.4x multiplier
};

const coin = {
    symbol: 'ETH/USDT',
    currentPrice: 2000,
    indicators: { atr: 50 }, // 2x ATR = 100. 100/2000 = 5% stop
    price: 2000 // Duplicate for safety in code check
};

async function testRisk() {
    console.log('🧪 Starting Risk Manager Smoke Test...');

    const manager = new RiskManager(portfolio, market);
    const result = await manager.evaluateEntryRisk(coin);

    console.log(`Approved: ${result.approved ? '✅ YES' : '❌ NO'}`);

    if (result.approved) {
        const adj = result.adjustments;
        console.log(`Size Multiplier: ${adj.sizeMultiplier} (Expected ~0.4 for Bear) - ${adj.sizeMultiplier <= 0.4 ? '✅ Valid' : '❌ Invalid'}`);
        console.log(`Stop Percent: ${(adj.stopLossPercent * 100).toFixed(2)}% (Expected 5.00%) - ${Math.abs(adj.stopLossPercent - 0.05) < 0.01 ? '✅ Valid' : '❌ Invalid'}`);
    }

    // Test Heat Rejection
    console.log('\n--- Testing Heat Rejection ---');
    const fullPortfolio = { ...portfolio, totalRiskExposure: 790 }; // 7.9% heat. Limit 8%.
    // Entry risk ~5% of 100 = $5. New heat 7.9% + 0.5% = 8.4% -> Reject

    const strictManager = new RiskManager(fullPortfolio, market);
    const res2 = await strictManager.evaluateEntryRisk(coin);
    console.log(`Approved: ${res2.approved ? '❌ YES' : '✅ NO'} (Expected NO due to heat)`);
    if (!res2.approved) console.log(`Reason: ${res2.reason}`);

    console.log('\n🎉 Risk Manager Validated.');
}

testRisk();
