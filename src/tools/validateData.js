/**
 * @fileoverview Data Validator
 * Checks downloaded historical data for gaps, nulls, and integrity.
 * 
 * Usage: node src/tools/validateData.js
 */

import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = './data/historical';

// Expected interval in ms per timeframe
const INTERVALS = {
    '1h': 60 * 60 * 1000,
    '4h': 4 * 60 * 60 * 1000,
    '1d': 24 * 60 * 60 * 1000
};

async function validateHistoricalData() {
    console.log('='.repeat(60));
    console.log('🔍 HISTORICAL DATA VALIDATION');
    console.log('='.repeat(60) + '\n');

    let files;
    try {
        files = await fs.readdir(DATA_DIR);
        files = files.filter(f => f.endsWith('.json'));
    } catch {
        console.error(`❌ Directory not found: ${DATA_DIR}`);
        console.log('   Run dataDownloader.js first.');
        process.exit(1);
    }

    if (files.length === 0) {
        console.error('❌ No JSON files found in data directory.');
        process.exit(1);
    }

    let totalIssues = 0;

    for (const file of files) {
        const filepath = path.join(DATA_DIR, file);
        const raw = await fs.readFile(filepath, 'utf-8');
        const candles = JSON.parse(raw);

        // Detect timeframe from filename
        const tfMatch = file.match(/_(1h|4h|1d)\.json$/);
        const timeframe = tfMatch ? tfMatch[1] : '4h';
        const interval = INTERVALS[timeframe] || INTERVALS['4h'];

        // --- Checks ---
        const issues = [];

        // 1. Null/undefined close prices
        const nullCloses = candles.filter(c => c[4] === null || c[4] === undefined || isNaN(c[4]));
        if (nullCloses.length > 0) {
            issues.push(`${nullCloses.length} null/NaN close prices`);
        }

        // 2. Zero volume candles
        const zeroVol = candles.filter(c => c[5] === 0);

        // 3. Gaps in timestamps
        const gaps = [];
        for (let i = 1; i < candles.length; i++) {
            const expected = candles[i - 1][0] + interval;
            const actual = candles[i][0];
            const diff = actual - expected;
            if (diff > interval * 0.5) { // Allow small tolerance
                gaps.push({
                    index: i,
                    expected: new Date(expected).toISOString(),
                    actual: new Date(actual).toISOString(),
                    missingCandles: Math.round(diff / interval)
                });
            }
        }
        if (gaps.length > 0) {
            issues.push(`${gaps.length} time gaps (${gaps.reduce((s, g) => s + g.missingCandles, 0)} missing candles)`);
        }

        // 4. Date range
        const firstDate = new Date(candles[0][0]).toISOString().split('T')[0];
        const lastDate = new Date(candles[candles.length - 1][0]).toISOString().split('T')[0];

        // 5. Duplicate timestamps
        const timestamps = candles.map(c => c[0]);
        const uniqueTs = new Set(timestamps);
        if (uniqueTs.size !== timestamps.length) {
            issues.push(`${timestamps.length - uniqueTs.size} duplicate timestamps`);
        }

        // --- Report ---
        const emoji = issues.length === 0 ? '✅' : '⚠️';
        console.log(`${emoji} ${file}`);
        console.log(`   Candles: ${candles.length} | Range: ${firstDate} → ${lastDate}`);
        console.log(`   Zero-vol: ${zeroVol.length} | Gaps: ${gaps.length}`);

        if (issues.length > 0) {
            issues.forEach(i => console.log(`   ❗ ${i}`));
            totalIssues += issues.length;
        }
        console.log();
    }

    console.log('='.repeat(60));
    if (totalIssues === 0) {
        console.log('✅ ALL DATA VALID - Ready for backtesting');
    } else {
        console.log(`⚠️ ${totalIssues} issues found across ${files.length} files`);
        console.log('   Minor gaps are normal (exchange maintenance, holidays).');
        console.log('   The backtest engine handles gaps gracefully.');
    }
    console.log('='.repeat(60));
}

validateHistoricalData().catch(console.error);
