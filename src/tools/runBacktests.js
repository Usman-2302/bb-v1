/**
 * @fileoverview Multi-Period Backtest Runner
 * Runs backtests across multiple time periods and capital levels.
 * 
 * Usage: node src/tools/runBacktests.js
 */

import fs from 'fs/promises';
import BacktestEngine from './backtestEngine.js';

async function runMultiPeriodTests() {
    console.log('='.repeat(70));
    console.log('🧪 BULLETBRAIN MULTI-PERIOD BACKTEST');
    console.log('='.repeat(70));

    const testPeriods = [
        { name: '1 Week', start: '2024-12-25', end: '2025-01-01' },
        { name: '1 Month', start: '2024-12-01', end: '2025-01-01' },
        { name: '3 Months', start: '2024-10-01', end: '2025-01-01' },
        { name: '6 Months', start: '2024-07-01', end: '2025-01-01' },
        { name: '1 Year', start: '2024-01-01', end: '2025-01-01' },
        { name: '2 Years', start: '2023-01-01', end: '2025-01-01' },
        { name: '3 Years Full', start: '2022-01-01', end: '2025-01-01' }
    ];

    const capitalLevels = [80, 500, 2000];
    const coins = ['BTC/USDT', 'ETH/USDT', 'BNB/USDT', 'SOL/USDT', 'XRP/USDT'];

    const allResults = [];

    // ─── Run each period with base capital ($80) ───
    console.log('\n📊 PHASE 1: Multi-Period Test ($80 capital)\n');

    for (const period of testPeriods) {
        console.log(`\n${'─'.repeat(50)}`);
        console.log(`🧪 ${period.name}`);
        console.log(`${'─'.repeat(50)}`);

        const engine = new BacktestEngine({
            initialCapital: 80,
            startDate: period.start,
            endDate: period.end,
            coins,
            entryThreshold: 35,
            stopMultiplier: 1.5 // Multi-period optimized value
        });

        const result = await engine.run();
        if (!result) continue;

        allResults.push({ period: period.name, capital: 80, ...result });
        printSummary(period.name, result);
    }

    // ─── Run full 3yr with different capital levels ───
    console.log('\n\n📊 PHASE 2: Capital Scaling Test (3 Years)\n');

    for (const capital of capitalLevels) {
        console.log(`\n${'─'.repeat(50)}`);
        console.log(`💰 Capital: $${capital}`);
        console.log(`${'─'.repeat(50)}`);

        const engine = new BacktestEngine({
            initialCapital: capital,
            startDate: '2022-01-01',
            endDate: '2025-01-01',
            coins,
            entryThreshold: 35,
            stopMultiplier: 1.5 // Multi-period optimized value
        });

        const result = await engine.run();
        if (!result) continue;

        allResults.push({ period: '3yr', capital, ...result });
        printSummary(`$${capital} / 3 Years`, result);
    }

    // ─── Save results ───
    await fs.mkdir('./data', { recursive: true });
    await fs.writeFile('./data/backtest_results.json', JSON.stringify(allResults, null, 2));

    // ─── Final Summary Table ───
    console.log('\n\n' + '='.repeat(70));
    console.log('📋 SUMMARY TABLE');
    console.log('='.repeat(70));
    console.log(
        'Period'.padEnd(18) +
        'Capital'.padEnd(10) +
        'Return%'.padEnd(10) +
        'WinRate'.padEnd(10) +
        'Trades'.padEnd(8) +
        'PF'.padEnd(7) +
        'MaxDD%'.padEnd(8) +
        'Final$'
    );
    console.log('-'.repeat(70));

    for (const r of allResults) {
        console.log(
            (r.period || '').padEnd(18) +
            (`$${r.capital || r.initialCapital}`).padEnd(10) +
            (`${r.totalReturn}%`).padEnd(10) +
            (`${r.winRate}%`).padEnd(10) +
            (`${r.totalTrades}`).padEnd(8) +
            (`${r.profitFactor}`).padEnd(7) +
            (`${r.maxDrawdown}%`).padEnd(8) +
            `$${r.finalCapital}`
        );
    }

    // ─── Success Criteria Check ───
    console.log('\n' + '='.repeat(70));
    console.log('🎯 SUCCESS CRITERIA CHECK (3 Years, $80)');
    console.log('='.repeat(70));

    const fullTest = allResults.find(r => r.period === '3 Years Full' && (r.capital === 80 || r.initialCapital === 80));
    if (fullTest) {
        const checks = [
            { name: 'Win Rate > 55%', pass: fullTest.winRate > 55, value: `${fullTest.winRate}%` },
            { name: 'Profit Factor > 1.5', pass: fullTest.profitFactor > 1.5, value: fullTest.profitFactor },
            { name: 'Max Drawdown < 20%', pass: fullTest.maxDrawdown < 20, value: `${fullTest.maxDrawdown}%` },
            { name: 'Total Trades > 100', pass: fullTest.totalTrades > 100, value: fullTest.totalTrades },
        ];

        const positivePeriods = allResults.filter(r => r.capital === 80 && r.totalReturn > 0).length;
        const totalPeriods = allResults.filter(r => r.capital === 80).length;
        checks.push({
            name: 'Positive in 80%+ periods',
            pass: (positivePeriods / totalPeriods) >= 0.8,
            value: `${positivePeriods}/${totalPeriods}`
        });

        for (const c of checks) {
            console.log(`${c.pass ? '✅' : '❌'} ${c.name}: ${c.value}`);
        }

        const allPass = checks.every(c => c.pass);
        console.log(`\n${allPass ? '🚀 ALL CRITERIA MET - Ready for live trading!' : '⚠️ Some criteria not met - Optimization needed.'}`);
    }

    console.log('\n💾 Results saved to data/backtest_results.json');
    console.log('='.repeat(70));
}

function printSummary(label, result) {
    console.log(`\n   📊 ${label} Results:`);
    console.log(`   Return:     ${result.totalReturn > 0 ? '+' : ''}${result.totalReturn}%`);
    console.log(`   Final:      $${result.finalCapital}`);
    console.log(`   Trades:     ${result.totalTrades} (W: ${result.wins} / L: ${result.losses})`);
    console.log(`   Win Rate:   ${result.winRate}%`);
    console.log(`   Profit Factor: ${result.profitFactor}`);
    console.log(`   Max DD:     ${result.maxDrawdown}%`);
    console.log(`   Avg Hold:   ${result.avgHoldingHours}h`);
    console.log(`   Total Fees: $${result.totalFees}`);

    if (result.coinBreakdown) {
        console.log(`   Per-Coin:`);
        for (const [sym, data] of Object.entries(result.coinBreakdown)) {
            const wr = data.trades > 0 ? ((data.wins / data.trades) * 100).toFixed(0) : 0;
            console.log(`     ${sym.padEnd(12)} ${data.trades} trades | WR: ${wr}% | PnL: $${data.pnl.toFixed(2)}`);
        }
    }

    if (result.exitReasons) {
        console.log(`   Exit Reasons:`);
        for (const [reason, data] of Object.entries(result.exitReasons)) {
            console.log(`     ${reason.padEnd(18)} ${data.count} trades | PnL: $${data.pnl.toFixed(2)}`);
        }
    }
}

runMultiPeriodTests()
    .then(() => process.exit(0))
    .catch(err => {
        console.error('Fatal:', err);
        process.exit(1);
    });
