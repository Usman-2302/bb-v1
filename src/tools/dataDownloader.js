/**
 * @fileoverview Historical Data Downloader
 * Downloads 3 years of OHLCV candles from Binance for backtesting.
 * 
 * Usage: node src/tools/dataDownloader.js
 * Requires: VPN ON (for Binance access)
 */

import 'dotenv/config';
import ccxt from 'ccxt';
import fs from 'fs/promises';
import path from 'path';

class HistoricalDataDownloader {
    constructor() {
        this.exchange = new ccxt.binance({ enableRateLimit: true });
        this.dataDir = './data/historical';
    }

    /**
     * Download candles for a single coin/timeframe pair
     * Handles pagination (Binance returns max 1000 per request)
     */
    async downloadCoinData(symbol, timeframe, startDate, endDate) {
        console.log(`📥 Downloading ${symbol} ${timeframe} from ${startDate} to ${endDate}`);

        const allCandles = [];
        let since = new Date(startDate).getTime();
        const end = new Date(endDate).getTime();
        let requestCount = 0;

        while (since < end) {
            try {
                const candles = await this.exchange.fetchOHLCV(
                    symbol,
                    timeframe,
                    since,
                    1000 // Binance max per request
                );

                if (candles.length === 0) break;

                allCandles.push(...candles);
                since = candles[candles.length - 1][0] + 1; // Next ms after last candle
                requestCount++;

                // Progress
                const lastDate = new Date(candles[candles.length - 1][0]).toISOString().split('T')[0];
                process.stdout.write(`\r  📊 ${allCandles.length} candles (up to ${lastDate}) [${requestCount} requests]`);

                // Rate limit protection
                await this.sleep(this.exchange.rateLimit + 100);

            } catch (error) {
                console.error(`\n  ❌ Error: ${error.message}`);
                if (error.message.includes('429') || error.message.includes('rate')) {
                    console.log('  ⏳ Rate limited, waiting 30s...');
                    await this.sleep(30000);
                } else {
                    await this.sleep(5000);
                }
            }
        }

        console.log(`\n  ✅ Total: ${allCandles.length} candles`);
        return allCandles;
    }

    /**
     * Save candles to JSON file
     */
    async saveToFile(symbol, timeframe, candles) {
        const filename = `${symbol.replace('/', '_')}_${timeframe}.json`;
        const filepath = path.join(this.dataDir, filename);

        await fs.mkdir(this.dataDir, { recursive: true });
        await fs.writeFile(filepath, JSON.stringify(candles));

        const sizeMB = (Buffer.byteLength(JSON.stringify(candles)) / 1024 / 1024).toFixed(2);
        console.log(`  💾 Saved ${filepath} (${sizeMB} MB)\n`);
    }

    /**
     * Download all coins and timeframes
     */
    async downloadAll() {
        const coins = ['BTC/USDT', 'ETH/USDT', 'BNB/USDT', 'SOL/USDT', 'XRP/USDT'];
        const timeframes = ['15m', '4h', '1d'];
        const startDate = '2025-10-01'; // Oct 2025
        const endDate = '2026-02-20';   // Feb 2026

        console.log('='.repeat(60));
        console.log('📦 BULLETBRAIN HISTORICAL DATA DOWNLOADER');
        console.log('='.repeat(60));
        console.log(`Period: ${startDate} → ${endDate}`);
        console.log(`Coins: ${coins.join(', ')}`);
        console.log(`Timeframes: ${timeframes.join(', ')}`);
        console.log(`Total files: ${coins.length * timeframes.length}`);
        console.log('='.repeat(60) + '\n');

        const startTime = Date.now();
        let totalCandles = 0;

        for (const coin of coins) {
            console.log(`\n🪙 ${coin}`);
            console.log('-'.repeat(40));

            for (const tf of timeframes) {
                const candles = await this.downloadCoinData(coin, tf, startDate, endDate);
                if (candles.length > 0) {
                    await this.saveToFile(coin, tf, candles);
                    totalCandles += candles.length;
                }
            }
        }

        const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);

        console.log('='.repeat(60));
        console.log('✅ DOWNLOAD COMPLETE');
        console.log(`   Total candles: ${totalCandles.toLocaleString()}`);
        console.log(`   Time elapsed: ${elapsed} minutes`);
        console.log('='.repeat(60));
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// --- Run ---
const downloader = new HistoricalDataDownloader();
downloader.downloadAll()
    .then(() => process.exit(0))
    .catch(err => {
        console.error('Fatal error:', err);
        process.exit(1);
    });
