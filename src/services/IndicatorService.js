/**
 * @fileoverview Indicator Service
 * Orchestrates fetching historical data and calculating technical indicators.
 */

import HistoricalDataService from './HistoricalDataService.js';
import { calculateRSI, calculateBollinger, calculateEMA, calculateATR, calculateVWAP } from '../utils/indicators.js';
import { info, warn } from './LoggerService.js';

class IndicatorService {

    /**
     * Calculate all indicators for a symbol using real data
     * @param {string} symbol - e.g., 'BTC/USDT'
     * @returns {Promise<Object>} Indicator object matching MarketScanner needs
     */
    async calculateRealIndicators(symbol) {
        // 1. Fetch Data Concurrently
        const [dailyCloses, minuteCandles] = await Promise.all([
            HistoricalDataService.getDailyCloses(symbol, 250), // Need 200 for EMA + buffer
            HistoricalDataService.getCandles(symbol, '1m', 50)  // Need 20 for Bollinger + buffer
        ]);

        if (dailyCloses.length < 200) {
            warn(`Insufficient daily history for ${symbol}: ${dailyCloses.length}/200`);
            // Fallback: return neutral/safe values to prevent bad trades
            return this.getNeutralIndicators();
        }

        if (minuteCandles.length < 20) {
            warn(`Insufficient minute history for ${symbol}: ${minuteCandles.length}/20`);
            return this.getNeutralIndicators();
        }

        // 2. Extract price arrays
        const minuteCloses = minuteCandles.map(c => c[4]);
        const currentPrice = minuteCloses[minuteCloses.length - 1];

        // 3. Calculate Indicators

        // RSI (Daily, 14 period)
        const rsiDaily = calculateRSI(dailyCloses, 14);

        // EMA 200 (Daily)
        const emaSeries = calculateEMA(dailyCloses, 200);
        const ema200 = emaSeries[emaSeries.length - 1];

        // Bollinger Bands (1m, 20 period, 2 stdDev)
        const bb = calculateBollinger(minuteCloses, 20, 2);

        // ATR (1m, 14 period) - used for stop loss on current timeframe
        const atr = calculateATR(minuteCandles, 14);

        // VWAP (1m, 24 period)
        const vwap = calculateVWAP(minuteCandles, 24);

        return {
            rsiDaily: rsiDaily,
            bollinger: bb || { percentB: 0.5, bandwidth: 0 }, // Safety fallback
            ema200: ema200,
            atr: atr,
            vwap: vwap
        };
    }

    getNeutralIndicators() {
        return {
            rsiDaily: 50,
            bollinger: { percentB: 0.5, bandwidth: 0 },
            ema200: 0,
            atr: 0,
            vwap: 0
        };
    }
}

export default new IndicatorService();
