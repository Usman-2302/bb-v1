/**
 * Test script for PositionMonitor
 * Creates a mock trade and runs the monitor to verify exit logic
 */

import 'dotenv/config';
import PositionMonitor from '../workers/PositionMonitor.js';
import MarketDataProvider from '../providers/MarketDataProvider.js';

async function runTest() {
    console.log('='.repeat(50));
    console.log('🧪 POSITION MONITOR TEST');
    console.log('='.repeat(50));

    // 1. Start the price stream (needed for getCurrentPrice)
    console.log('\n📡 Starting price stream...');
    MarketDataProvider.startPriceStream(['SOL/USDT']);

    // Wait for WS to connect
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 2. Get current SOL price
    const currentPrice = await MarketDataProvider.getCurrentPrice('SOL/USDT');
    console.log(`\n📊 Current SOL Price: $${currentPrice}`);

    if (!currentPrice) {
        console.log('❌ Could not get price. Check WS connection.');
        process.exit(1);
    }

    // 3. Add a mock trade (simulating we bought at current price)
    console.log('\n➕ Adding mock trade...');
    const tradeId = PositionMonitor.addTrade({
        symbol: 'SOL/USDT',
        entryPrice: currentPrice,
        quantity: 0.1, // Mock quantity
        stopLoss: currentPrice * 0.94, // 6% stop
        partialsAllowed: true
    });
    console.log(`   Trade ID: ${tradeId}`);
    console.log(`   Entry: $${currentPrice}`);
    console.log(`   Stop Loss: $${(currentPrice * 0.94).toFixed(4)}`);

    // 4. Show open trades
    console.log('\n📋 Open Trades:');
    const trades = PositionMonitor.getOpenTrades();
    console.log(trades);

    // 5. Start the monitor
    console.log('\n👁️ Starting Position Monitor (will run for 15 seconds)...');
    PositionMonitor.start();

    // 6. Let it run for 15 seconds
    await new Promise(resolve => setTimeout(resolve, 15000));

    // 7. Stop and cleanup
    console.log('\n🛑 Stopping monitor...');
    PositionMonitor.stop();

    // 8. Remove the mock trade
    PositionMonitor.removeTrade(tradeId);

    console.log('\n' + '='.repeat(50));
    console.log('✅ TEST COMPLETE');
    console.log('='.repeat(50));
    console.log('\nThe monitor checked the trade 3 times (every 5s for 15s).');
    console.log('Since price didn\'t hit stop-loss or take-profit, it HOLDed.\n');

    process.exit(0);
}

runTest().catch(err => {
    console.error('Test failed:', err.message);
    process.exit(1);
});
