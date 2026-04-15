/**
 * @fileoverview Historical Data Service
 * Fetches and caches historical OHLCV data from Binance via CCXT.
 * Used for indicator calculations (RSI, EMA, Bollinger, etc.)
 */

import ccxt from 'ccxt';
import ExchangeService from '../exchange/ExchangeService.js';
import { info, warn, error } from './LoggerService.js';

class HistoricalDataService {
    constructor() {
        this.cache = new Map(); // Key: `${symbol}_${timeframe}` -> { timestamp, candles }
        this.CACHE_TTL = 60 * 60 * 1000; // 1 HOUR TTL for Daily candles (they don't change often)
        this.SHORT_CACHE_TTL = 5 * 60 * 1000; // 5 minutes TTL for 1m candles (reduced API calls)
    }

    /**
     * Get historical candles (cached or fresh)
     * @param {string} symbol - e.g., 'BTC/USDT'
     * @param {string} timeframe - e.g., '1d', '1h', '1m'
     * @param {number} limit - Number of candles needed
     * @returns {Promise<Array>} OHLCV candles
     */
    async getCandles(symbol, timeframe, limit = 100) {
        const cacheKey = `${symbol}_${timeframe}`;
        const cached = this.cache.get(cacheKey);
        const ttl = timeframe === '1d' ? this.CACHE_TTL : this.SHORT_CACHE_TTL;

        // Return cached if valid
        if (cached && (Date.now() - cached.timestamp < ttl) && cached.candles.length >= limit) {
            return cached.candles.slice(-limit);
        }

        // Fetch fresh data
        return await this.fetchAndCache(symbol, timeframe, limit, cacheKey);
    }

    /**
     * Fetch from Exchange and update cache
     */
    async fetchAndCache(symbol, timeframe, limit, cacheKey) {
        try {
            // Ensure exchange is initialized
            if (!ExchangeService.exchange) {
                throw new Error('Exchange not initialized');
            }

            // CCXT fetchOHLCV(symbol, timeframe, since, limit)
            // We don't specify 'since' to get the most recent 'limit' candles
            const candles = await ExchangeService.exchange.fetchOHLCV(symbol, timeframe, undefined, limit + 20); // Fetch a bit more for safety

            if (!candles || candles.length === 0) {
                warn(`No history found for ${symbol} ${timeframe}`);
                return [];
            }

            // Update cache
            this.cache.set(cacheKey, {
                timestamp: Date.now(),
                candles: candles
            });

            info(`📊 Fetched ${candles.length} candles for ${symbol} ${timeframe}`);
            return candles.slice(-limit);

        } catch (err) {
            error(`Failed to fetch history for ${symbol} ${timeframe}: ${err.message}`, { code: err.code });
            // Return cached stale data if available as fallback
            const cached = this.cache.get(cacheKey);
            if (cached) {
                warn(`Returning stale data for ${symbol} ${timeframe}`);
                return cached.candles.slice(-limit);
            }
            return [];
        }
    }

    /**
     * Get Daily closes (for RSI, EMA)
     */
    async getDailyCloses(symbol, limit = 200) {
        const candles = await this.getCandles(symbol, '1d', limit);
        return candles.map(c => c[4]); // Index 4 is Close Price
    }

    /**
     * Get recent closes (for Bollinger/Lower timeframes)
     */
    async getRecentCloses(symbol, timeframe = '1m', limit = 50) {
        const candles = await this.getCandles(symbol, timeframe, limit);
        return candles.map(c => c[4]);
    }
}

export default new HistoricalDataService();
