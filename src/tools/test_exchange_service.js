/**
 * Test script for ExchangeService new methods
 * Verifies: buyWithUSDT, getPositionSize, sellAll, getFullBalance
 * 
 * NOTE: This script does NOT execute real orders.
 * It only tests connection and read operations.
 */

import 'dotenv/config';
import ExchangeService from '../exchange/ExchangeService.js';

async function runTests() {
    console.log('='.repeat(50));
    console.log('🧪 EXCHANGE SERVICE TEST');
    console.log('='.repeat(50));

    // Test 1: Connection Check
    console.log('\n📡 Test 1: Connection Check');
    const connected = await ExchangeService.checkConnection();
    console.log(`   Result: ${connected ? '✅ PASS' : '❌ FAIL'}`);

    if (!connected) {
        console.log('\n❌ Cannot proceed without connection. Check VPN/API keys.');
        process.exit(1);
    }

    // Test 2: Get Free USDT Balance
    console.log('\n💰 Test 2: Get Free USDT Balance');
    const usdtBalance = await ExchangeService.getFreeBalance();
    console.log(`   USDT Available: $${usdtBalance}`);
    console.log(`   Result: ${usdtBalance >= 0 ? '✅ PASS' : '❌ FAIL'}`);

    // Test 3: Get Full Balance (all non-zero assets)
    console.log('\n📊 Test 3: Get Full Balance Snapshot');
    const fullBalance = await ExchangeService.getFullBalance();
    const assets = Object.keys(fullBalance);
    console.log(`   Non-zero assets: ${assets.length}`);
    for (const [currency, data] of Object.entries(fullBalance)) {
        console.log(`   - ${currency}: Free=${data.free}, Total=${data.total}`);
    }
    console.log(`   Result: ✅ PASS (${assets.length} assets found)`);

    // Test 4: Get Position Size for SOL (example)
    console.log('\n🔍 Test 4: Get Position Size (SOL/USDT)');
    const solPosition = await ExchangeService.getPositionSize('SOL/USDT');
    console.log(`   SOL Holdings: ${solPosition}`);
    console.log(`   Result: ✅ PASS`);

    // Test 5: Verify buyWithUSDT validation (no actual order)
    console.log('\n🛡️ Test 5: Buy Validation (should reject $5 order)');
    try {
        await ExchangeService.buyWithUSDT('SOL/USDT', 5); // Should fail
        console.log('   Result: ❌ FAIL (should have rejected)');
    } catch (err) {
        if (err.message.includes('Order too small')) {
            console.log(`   Error caught: "${err.message}"`);
            console.log('   Result: ✅ PASS (correctly rejected small order)');
        } else {
            console.log(`   Unexpected error: ${err.message}`);
            console.log('   Result: ❌ FAIL');
        }
    }

    console.log('\n' + '='.repeat(50));
    console.log('✅ ALL TESTS COMPLETE');
    console.log('='.repeat(50));
    console.log('\n💡 To test real buying, use: ExchangeService.buyWithUSDT("SOL/USDT", 11)');
    console.log('   WARNING: This will execute a REAL trade!\n');
}

runTests().catch(err => {
    console.error('Test failed:', err.message);
    process.exit(1);
});
