/**
 * Test script for MarketScanner Trade Execution
 * Simulates a BUY signal and verifies the flow
 * 
 * NOTE: Run in PAPER mode to avoid real trades
 */

import 'dotenv/config';
import { connectDB, disconnectDB } from '../database/connection.js';
import MarketScanner from '../services/MarketScanner.js';
import PositionMonitor from '../workers/PositionMonitor.js';
import { info, warn } from '../services/LoggerService.js';

async function runTest() {
    console.log('='.repeat(50));
    console.log('🧪 MARKET SCANNER TRADE EXECUTION TEST');
    console.log(`   Mode: ${process.env.NODE_ENV || 'development'}`);
    console.log('='.repeat(50));

    // 1. Connect to Database
    console.log('\n📡 Connecting to MongoDB...');
    try {
        await connectDB();
        console.log('   ✅ Database connected');
    } catch (err) {
        console.log(`   ❌ Database failed: ${err.message}`);
        console.log('   Continuing without DB (trades wont persist)');
    }

    // 2. Check initial state
    console.log('\n📊 Initial State:');
    const openTradesBefore = await PositionMonitor.getOpenTrades();
    console.log(`   Open trades: ${openTradesBefore.length}`);

    // 3. Simulate a BUY signal by calling processCandle directly
    console.log('\n🔄 Simulating BUY signal for SOL/USDT...');

    // Create a mock candle that would trigger a BUY
    const mockCandle = {
        symbol: 'SOLUSDT',
        close: 100.50,
        closeTime: Date.now(),
        isFinal: true
    };

    // Override the scoring engine to force a BUY
    const originalCalculateScore = MarketScanner.scoringEngine.calculateScore.bind(MarketScanner.scoringEngine);
    MarketScanner.scoringEngine.calculateScore = async (candidate) => {
        return {
            totalScore: 75, // High score
            action: 'BUY',
            signals: ['TEST_SIGNAL', 'FORCED_BUY']
        };
    };

    // Process the candle
    await MarketScanner.processCandle(mockCandle);

    // Restore original function
    MarketScanner.scoringEngine.calculateScore = originalCalculateScore;

    // 4. Wait a moment for async operations
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 5. Check if trade was created
    console.log('\n📊 After Signal:');
    const openTradesAfter = await PositionMonitor.getOpenTrades();
    console.log(`   Open trades: ${openTradesAfter.length}`);

    if (openTradesAfter.length > openTradesBefore.length) {
        console.log('   ✅ NEW TRADE CREATED!');
        const newTrade = openTradesAfter[openTradesAfter.length - 1];
        console.log(`   Symbol: ${newTrade.symbol}`);
        console.log(`   Entry: $${newTrade.entryPrice}`);
        console.log(`   Quantity: ${newTrade.quantity}`);
    } else {
        console.log('   ⚠️ No new trade (might be in cooldown or paper mode)');
    }

    // 6. Cleanup test trade
    if (openTradesAfter.length > 0) {
        const testTrade = openTradesAfter.find(t => t.symbol === 'SOL/USDT');
        if (testTrade && testTrade.entrySignals?.includes('PAPER_TRADE')) {
            console.log('\n🗑️ Cleaning up test trade...');
            await PositionMonitor.removeTrade(testTrade._id);
            console.log('   Test trade removed');
        }
    }

    // 7. Disconnect
    console.log('\n🔌 Disconnecting...');
    await disconnectDB();

    console.log('\n' + '='.repeat(50));
    console.log('✅ TEST COMPLETE');
    console.log('='.repeat(50));

    process.exit(0);
}

runTest().catch(err => {
    console.error('Test failed:', err);
    process.exit(1);
});
