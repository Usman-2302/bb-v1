/**
 * @fileoverview Short-Term Parameter Optimization
 * Runs a grid search specifically targeted at the last 3-6 months.
 * 
 * Usage: node src/tools/shortTermOptimizer.js
 */

import fs from 'fs/promises';
import BacktestEngine from './backtestEngine.js';

async function runOptimizer() {
    console.log('='.repeat(70));
    console.log('🧪 BULLETBRAIN SHORT-TERM OPTIMIZER');
    console.log('='.repeat(70) + '\n');

    // Load data once to check if available
    const files = await fs.readdir('./data/historical').catch(() => []);
    if (files.length === 0) {
        console.error('❌ No historical data found. Run dataDownloader.js first.');
        process.exit(1);
    }

    // Define search grid focused on Risk Management and V-Shape Bounces
    // Define search grid focused on surviving 15m wicks (Wider stops, looser trails)
    const grid = {
        stopMultiplier: [2.0, 2.5, 3.0, 3.5],    // Wider stops to survive 15m slippage
        trailingActivation: [4.5, 6.0, 7.5],     // Give the trade more room to run before trailing
        bullThreshold: [30],                     // Lock this down based on previous findings
        confluenceBonus: [15, 20]                // How heavily to weight deep mean-reversion
    };

    const coins = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT'];

    // Testing Periods
    // We only need to optimize against the exact 4-month data we just downloaded
    // October 2025 to February 2026
    const testingWindows = [
        { name: 'Recent 4-Month', start: '2025-10-01', end: '2026-02-21' }
    ];

    // Generate combinations
    const combinations = [];
    for (const stop of grid.stopMultiplier) {
        for (const trail of grid.trailingActivation) {
            for (const bull of grid.bullThreshold) {
                for (const conf of grid.confluenceBonus) {
                    for (const window of testingWindows) {
                        combinations.push({
                            stopMultiplier: stop,
                            trailingActivation: trail,
                            bullThreshold: bull,
                            confluenceBonus: conf,
                            window: window
                        });
                    }
                }
            }
        }
    }

    console.log(`🔍 Testing ${combinations.length} parameter sets across 3 rolling windows...`);
    console.log(`   Coins: ${coins.join(', ')}`);

    const results = [];
    let counter = 0;
    const startTime = Date.now();

    for (const params of combinations) {
        counter++;
        process.stdout.write(`\r   Running test ${counter}/${combinations.length}...`);

        const engine = new BacktestEngine({
            initialCapital: 500,
            startDate: params.window.start,
            endDate: params.window.end,
            coins,
            // Dynamic Optimization parameters passed to engine
            stopMultiplier: params.stopMultiplier,
            trailingActivation: params.trailingActivation,
            bullThreshold: params.bullThreshold,
            confluenceBonus: params.confluenceBonus,
            use15mExits: true // Enable True Multi-Timeframe intra-candle simulation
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
            results.push({
                params,
                return: result.totalReturn,
                profitFactor: result.profitFactor,
                maxDD: result.maxDrawdownPercent || result.maxDrawdown,
                trades: result.totalTrades,
                winRate: result.winRate,
                exitReasons: result.exitReasons
            });
        }
    }

    // Sort by Profit Factor first, then Returns
    results.sort((a, b) => {
        if (b.profitFactor === a.profitFactor) {
            return b.return - a.return;
        }
        return b.profitFactor - a.profitFactor;
    });

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log(`\n\n✅ Optimization Complete in ${elapsed}s\n`);

    console.log('🏆 TOP PARAMETER SETS BY WINDOW (Highest Return & PF > 1.5)');
    console.log('='.repeat(95));
    console.log('Window           | StopMult  Trail%  BullThresh  ConfBonus | Return%   PF     MaxDD%   Trades');
    console.log('-'.repeat(95));

    if (results.length === 0) {
        console.log('   No profitable parameter sets found.');
    } else {
        const windows = [...new Set(results.map(r => r.params.window.name))];
        for (const w of windows) {
            const windowResults = results.filter(r => r.params.window.name === w && r.profitFactor >= 1.5);
            // Sort by Return highest to lowest
            windowResults.sort((a, b) => b.return - a.return);

            for (const r of windowResults.slice(0, 3)) { // Top 3 per window
                console.log(
                    `${r.params.window.name}`.padEnd(16) + ' | ' +
                    `${r.params.stopMultiplier}`.padEnd(10) +
                    `${r.params.trailingActivation}`.padEnd(8) +
                    `${r.params.bullThreshold}`.padEnd(12) +
                    `${r.params.confluenceBonus}`.padEnd(10) +
                    `| ${(r.return || 0).toFixed(1)}%`.padEnd(10) +
                    `${(r.profitFactor || 0).toFixed(2)}`.padEnd(7) +
                    `${r.trades}`
                );
                console.log(`     Exits -> ` + JSON.stringify(r.exitReasons));
            }
            console.log('-'.repeat(95));
        }
    }

    console.log('='.repeat(70));

    // Save to file
    await fs.writeFile('./data/short_term_opt_results.json', JSON.stringify(results, null, 2));
    console.log('💾 Detailed results saved to data/short_term_opt_results.json');
}

runOptimizer().catch(console.error);
