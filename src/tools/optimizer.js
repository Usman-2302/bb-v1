/**
 * @fileoverview Parameter Optimization
 * Runs a grid search to find optimal trading parameters.
 * 
 * Usage: node src/tools/optimizer.js
 */

import fs from 'fs/promises';
import BacktestEngine from './backtestEngine.js';

async function runOptimizer() {
    console.log('='.repeat(70));
    console.log('🧪 BULLETBRAIN PARAMETER OPTIMIZER');
    console.log('='.repeat(70) + '\n');

    // Load data once to check if available
    const files = await fs.readdir('./data/historical').catch(() => []);
    if (files.length === 0) {
        console.error('❌ No historical data found. Run dataDownloader.js first.');
        process.exit(1);
    }

    // Define search grid
    const grid = {
        entryThreshold: [35, 40, 45, 50],
        rsiLow: [30, 35, 40],
        stopMultiplier: [1.5, 2.0, 2.5]
    };

    const coins = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT'];
    const period = { start: '2024-01-01', end: '2025-01-01' }; // Test on 1 year

    // Generate combinations
    const combinations = [];
    for (const threshold of grid.entryThreshold) {
        for (const rsi of grid.rsiLow) {
            for (const stop of grid.stopMultiplier) {
                combinations.push({
                    entryThreshold: threshold,
                    rsiLow: rsi,
                    stopMultiplier: stop
                });
            }
        }
    }

    console.log(`🔍 Testing ${combinations.length} parameter combinations on 1 year of data...`);
    console.log(`   Coins: ${coins.join(', ')}`);

    const results = [];
    let counter = 0;
    const startTime = Date.now();

    for (const params of combinations) {
        counter++;
        process.stdout.write(`\r   Running test ${counter}/${combinations.length}...`);

        const engine = new BacktestEngine({
            initialCapital: 500,
            startDate: period.start,
            endDate: period.end,
            coins,
            // Optimization parameters
            entryThreshold: params.entryThreshold,
            stopMultiplier: params.stopMultiplier,
            // Just pass rsiLow to config so engine can use it if we modify it to accept dynamic RSI
            ...params
        });

        // Suppress console.log during optimization
        const originalLog = console.log;
        console.log = () => { };

        let result;
        try {
            result = await engine.run();
        } finally {
            console.log = originalLog; // Restore logging
        }

        if (result) {
            // Calculate Sharpe (simplified: Return / MaxDD)
            const sharpeProxy = result.maxDrawdown > 0 ? result.totalReturn / result.maxDrawdown : 0;

            results.push({
                params,
                return: result.totalReturn,
                maxDD: result.maxDrawdown,
                sharpe: sharpeProxy,
                trades: result.totalTrades,
                winRate: result.winRate
            });
        }
    }

    // Sort by Sharpe Proxy (Return/Risk)
    results.sort((a, b) => b.sharpe - a.sharpe);

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log(`\n\n✅ Optimization Complete in ${elapsed}s\n`);

    console.log('🏆 TOP 5 PARAMETER SETS');
    console.log('='.repeat(70));
    console.log('Threshold  RSI  StopMult | Return%   MaxDD%   Sharpe   Trades  WinRate%');
    console.log('-'.repeat(70));

    if (results.length === 0) {
        console.log('   No profitable parameter sets found.');
    } else {
        for (const r of results.slice(0, 5)) {
            if (!r || typeof r.return !== 'number') continue;
            console.log(
                `${r.params.entryThreshold}`.padEnd(11) +
                `${r.params.rsiLow}`.padEnd(5) +
                `${r.params.stopMultiplier}`.padEnd(9) +
                `| ${(r.return || 0).toFixed(1)}%`.padEnd(10) +
                `${(r.maxDrawdown || 0).toFixed(1)}%`.padEnd(9) +
                `${(r.sharpe || 0).toFixed(2)}`.padEnd(9) +
                `${r.trades}`.padEnd(8) +
                `${r.winRate}%`
            );
        }
    }

    console.log('='.repeat(70));

    // Save to file
    await fs.writeFile('./data/optimization_results.json', JSON.stringify(results, null, 2));
    console.log('💾 Detailed results saved to data/optimization_results.json');
}

runOptimizer().catch(console.error);
