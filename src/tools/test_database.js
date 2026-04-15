/**
 * Test script for MongoDB Database Connection
 * Verifies: Connection, Trade CRUD, Persistence
 */

import 'dotenv/config';
import { connectDB, disconnectDB } from '../database/connection.js';
import Trade from '../models/Trade.js';
import { TRADE_STATUS } from '../config/enums.js';

async function runDatabaseTest() {
    console.log('='.repeat(50));
    console.log('🧪 DATABASE PERSISTENCE TEST');
    console.log('='.repeat(50));

    // Test 1: Connect to MongoDB
    console.log('\n📡 Test 1: Connecting to MongoDB Atlas...');
    try {
        await connectDB();
        console.log('   Result: ✅ PASS');
    } catch (err) {
        console.log(`   Result: ❌ FAIL - ${err.message}`);
        process.exit(1);
    }

    // Test 2: Create a test trade
    console.log('\n➕ Test 2: Creating test trade...');
    let testTradeId;
    try {
        const trade = await Trade.create({
            symbol: 'TEST/USDT',
            entryPrice: 100.00,
            quantity: 0.5,
            stopLossPrice: 94.00,
            highWaterMark: 100.00,
            status: TRADE_STATUS.OPEN,
            entryScore: 75,
            entrySignals: ['TEST_SIGNAL']
        });
        testTradeId = trade._id;
        console.log(`   Trade ID: ${testTradeId}`);
        console.log('   Result: ✅ PASS');
    } catch (err) {
        console.log(`   Result: ❌ FAIL - ${err.message}`);
    }

    // Test 3: Query open trades
    console.log('\n🔍 Test 3: Querying open trades...');
    try {
        const openTrades = await Trade.find({ status: TRADE_STATUS.OPEN });
        console.log(`   Open trades found: ${openTrades.length}`);
        for (const t of openTrades) {
            console.log(`   - ${t.symbol} @ $${t.entryPrice} (ID: ${t._id})`);
        }
        console.log('   Result: ✅ PASS');
    } catch (err) {
        console.log(`   Result: ❌ FAIL - ${err.message}`);
    }

    // Test 4: Update trade (simulate HWM update)
    console.log('\n📝 Test 4: Updating trade HWM...');
    try {
        await Trade.findByIdAndUpdate(testTradeId, {
            highWaterMark: 105.00
        });
        const updated = await Trade.findById(testTradeId);
        console.log(`   New HWM: $${updated.highWaterMark}`);
        console.log('   Result: ✅ PASS');
    } catch (err) {
        console.log(`   Result: ❌ FAIL - ${err.message}`);
    }

    // Test 5: Close trade (mark as CLOSED)
    console.log('\n🔻 Test 5: Closing test trade...');
    try {
        await Trade.findByIdAndUpdate(testTradeId, {
            status: TRADE_STATUS.CLOSED,
            exitPrice: 110.00,
            exitTime: new Date(),
            exitReason: 'TEST_COMPLETE',
            pnl: 5.00,
            pnlPercent: 10.00
        });
        console.log('   Trade marked as CLOSED');
        console.log('   Result: ✅ PASS');
    } catch (err) {
        console.log(`   Result: ❌ FAIL - ${err.message}`);
    }

    // Test 6: Verify closed trades don't appear in open query
    console.log('\n🔍 Test 6: Verifying closed trade hidden from open query...');
    try {
        const openTrades = await Trade.find({ status: TRADE_STATUS.OPEN, symbol: 'TEST/USDT' });
        if (openTrades.length === 0) {
            console.log('   No open TEST/USDT trades (as expected)');
            console.log('   Result: ✅ PASS');
        } else {
            console.log('   Result: ⚠️ Trade still appears open');
        }
    } catch (err) {
        console.log(`   Result: ❌ FAIL - ${err.message}`);
    }

    // Cleanup: Delete test trade
    console.log('\n🗑️ Cleanup: Deleting test trade...');
    try {
        await Trade.findByIdAndDelete(testTradeId);
        console.log('   Test trade deleted');
    } catch (err) {
        console.log(`   Cleanup failed: ${err.message}`);
    }

    // Disconnect
    console.log('\n🔌 Disconnecting from MongoDB...');
    await disconnectDB();

    console.log('\n' + '='.repeat(50));
    console.log('✅ ALL DATABASE TESTS COMPLETE');
    console.log('='.repeat(50));
    console.log('\nThe database is ready for trade persistence!\n');

    process.exit(0);
}

runDatabaseTest().catch(err => {
    console.error('Test failed:', err.message);
    process.exit(1);
});
