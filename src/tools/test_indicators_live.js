/**
 * Test Script for Real Indicator Calculations
 * Verifies that we can fetch history and calculate RSI, Bollinger, etc.
 */

import 'dotenv/config';
import IndicatorService from '../services/IndicatorService.js';
import ExchangeService from '../exchange/ExchangeService.js';
import { info } from '../services/LoggerService.js';

async function runTest() {
    console.log('='.repeat(50));
    console.log('📊 REAL INDICATOR CALCULATION TEST');
    console.log('='.repeat(50));

    // 1. Initialize Exchange
    console.log('\n🔑 Exchange Service Auto-Initialized');

    // 2. Test Symbols
    const symbols = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT'];

    for (const symbol of symbols) {
        console.log(`\n🔍 Analyzing ${symbol}...`);
        console.time(`Calc ${symbol}`);

        try {
            const indicators = await IndicatorService.calculateRealIndicators(symbol);

            console.log(`   RSI (14d):     ${indicators.rsiDaily.toFixed(2)}`);
            console.log(`   EMA (200d):    ${indicators.ema200.toFixed(2)}`);
            console.log(`   Bollinger %B:  ${indicators.bollinger.percentB.toFixed(2)}`);
            console.log(`   ATR (14m):     ${indicators.atr.toFixed(4)}`);
            console.log(`   VWAP:          ${indicators.vwap.toFixed(4)}`);

        } catch (err) {
            console.error(`   ❌ Failed: ${err.message}`);
        }

        console.timeEnd(`Calc ${symbol}`);
    }

    console.log('\n' + '='.repeat(50));
    process.exit(0);
}

runTest().catch(err => {
    console.error(err);
    process.exit(1);
});
