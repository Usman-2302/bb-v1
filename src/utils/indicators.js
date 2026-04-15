/**
 * @fileoverview Technical Analysis Indicators
 * Provides mathematical formulas for RSI, Bollinger, SMA, EMA, VWAP, ATR
 */

import { IndicatorError } from './errors.js';

/**
 * Calculate Simple Moving Average (SMA)
 * @param {number[]} data - Array of close prices
 * @param {number} period - SMA period
 * @returns {number[]} Array of SMA values
 */
export function calculateSMA(data, period) {
    if (!data || data.length < period) return [];

    const sma = [];
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            sma.push(null);
            continue;
        }
        const slice = data.slice(i - period + 1, i + 1);
        const sum = slice.reduce((a, b) => a + b, 0);
        sma.push(sum / period);
    }
    return sma;
}

/**
 * Calculate Exponential Moving Average (EMA)
 * @param {number[]} data - Array of close prices
 * @param {number} period - EMA period
 * @returns {number[]} Array of EMA values
 */
export function calculateEMA(data, period) {
    if (!data || data.length === 0) return [];

    const k = 2 / (period + 1);
    const ema = [data[0]]; // Start with first valid value

    for (let i = 1; i < data.length; i++) {
        const val = data[i] * k + ema[i - 1] * (1 - k);
        ema.push(val);
    }
    return ema;
}

/**
 * Calculate RSI (Relative Strength Index)
 * @param {number[]} closes - Array of close prices
 * @param {number} period - RSI period (default 14)
 * @returns {number} Latest RSI value
 */
export function calculateRSI(closes, period = 14) {
    if (!closes || closes.length < period + 1) return 50; // Insufficient data

    let gains = 0;
    let losses = 0;

    // First calc (SMA method)
    for (let i = 1; i <= period; i++) {
        const diff = closes[i] - closes[i - 1];
        if (diff > 0) gains += diff;
        else losses += Math.abs(diff);
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;

    // Smoothing (Wilder's method)
    for (let i = period + 1; i < closes.length; i++) {
        const diff = closes[i] - closes[i - 1];
        const gain = diff > 0 ? diff : 0;
        const loss = diff < 0 ? Math.abs(diff) : 0;

        avgGain = (avgGain * (period - 1) + gain) / period;
        avgLoss = (avgLoss * (period - 1) + loss) / period;
    }

    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
}

/**
 * Calculate Average True Range (ATR)
 * @param {Array} candles - OHLCV candlesticks
 * @param {number} period - ATR period (14)
 * @returns {number} Latest ATR value
 */
export function calculateATR(candles, period = 14) {
    if (!candles || candles.length < period + 1) return 0;

    // Helper to get True Range
    const getTR = (i) => {
        const high = candles[i][2];
        const low = candles[i][3];
        const prevClose = candles[i - 1][4];

        return Math.max(
            high - low,
            Math.abs(high - prevClose),
            Math.abs(low - prevClose)
        );
    };

    // First ATR (Simple Average)
    let sumTR = 0;
    for (let i = 1; i <= period; i++) {
        sumTR += getTR(i);
    }
    let prevATR = sumTR / period;

    // Subsequent ATRs (Smoothed)
    for (let i = period + 1; i < candles.length; i++) {
        const tr = getTR(i);
        prevATR = ((prevATR * (period - 1)) + tr) / period;
    }

    return prevATR;
}

/**
 * Calculate Bollinger Bands
 * @param {number[]} closes - Array of close prices
 * @param {number} period - SMA period (20)
 * @param {number} stdDev - Standard deviation multiplier (2)
 * @returns {Object} { upper, middle, lower, bandwidth, position }
 */
export function calculateBollinger(closes, period = 20, stdDev = 2) {
    if (!closes || closes.length < period) return null;

    const slice = closes.slice(-period);
    const mean = slice.reduce((a, b) => a + b, 0) / period;

    const squaredDiffs = slice.map(x => Math.pow(x - mean, 2));
    const variance = squaredDiffs.reduce((a, b) => a + b, 0) / period;
    const sd = Math.sqrt(variance);

    const upper = mean + (stdDev * sd);
    const lower = mean - (stdDev * sd);
    const currentPrice = closes[closes.length - 1];

    // %B Calculation (Position within bands)
    const position = (currentPrice - lower) / (upper - lower);

    return {
        upper,
        middle: mean,
        lower,
        bandwidth: ((upper - lower) / mean) * 100,
        position: position,
        percentB: position * 100
    };
}

/**
 * Calculate VWAP (Volume Weighted Average Price)
 * @param {Array} candles - OHLCV candlesticks [[t,o,h,l,c,v], ...]
 * @param {number} period - Number of periods to look back
 * @returns {number} VWAP value
 */
export function calculateVWAP(candles, period = 24) {
    if (!candles || candles.length < period) return 0;

    const slice = candles.slice(-period);

    let cumVolPrice = 0;
    let cumVol = 0;

    for (const candle of slice) {
        const [time, open, high, low, close, volume] = candle;
        const typicalPrice = (high + low + close) / 3;

        cumVolPrice += typicalPrice * volume;
        cumVol += volume;
    }

    return cumVol > 0 ? cumVolPrice / cumVol : 0;
}

export default {
    calculateSMA,
    calculateEMA,
    calculateRSI,
    calculateATR,
    calculateBollinger,
    calculateVWAP
};
