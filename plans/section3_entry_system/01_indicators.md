# Component: Technical Indicators
**Path:** `src/utils/indicators.js`

## Purpose
Provides the mathematical foundation for all strategies. These functions must be robust, efficient, and match standard TradingView values.

## Implementation Details

```javascript
// src/utils/indicators.js

/**
 * Calculate Simple Moving Average (SMA)
 * @param {number[]} data - Array of close prices
 * @param {number} period - SMA period
 * @returns {number[]} Array of SMA values
 */
function calculateSMA(data, period) {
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
function calculateEMA(data, period) {
  const k = 2 / (period + 1);
  const ema = [data[0]]; // Start with first valid value/SMA approximation
  
  // NOTE: For better accuracy with minimal data, consider initializing with SMA of first 'period' elements
  // But for live streaming, simple recursive is standard
  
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
function calculateRSI(closes, period = 14) {
  if (closes.length < period + 1) return 50; // Insufficient data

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
 * Calculate Bollinger Bands
 * @param {number[]} closes - Array of close prices
 * @param {number} period - SMA period (20)
 * @param {number} stdDev - Standard deviation multiplier (2)
 * @returns {Object} { upper, middle, lower, bandwidth, position }
 */
function calculateBollinger(closes, period = 20, stdDev = 2) {
  if (closes.length < period) return null;

  const slice = closes.slice(-period);
  const mean = slice.reduce((a, b) => a + b, 0) / period;
  
  const squaredDiffs = slice.map(x => Math.pow(x - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / period;
  const sd = Math.sqrt(variance);

  const upper = mean + (stdDev * sd);
  const lower = mean - (stdDev * sd);
  const currentPrice = closes[closes.length -1];
  
  // %B Calculation (Position within bands)
  // 0 = at lower band, 0.5 = at middle, 1 = at upper
  const position = (currentPrice - lower) / (upper - lower);

  return {
    upper,
    middle: mean,
    lower,
    bandwidth: ((upper - lower) / mean) * 100,
    position: position, // Useful for scoring
    percentB: position * 100
  };
}

/**
 * Calculate VWAP (Volume Weighted Average Price)
 * @param {Array} candles - OHLCV candlesticks [[t,o,h,l,c,v], ...]
 * @param {number} period - Number of periods to look back
 * @returns {number} VWAP value
 */
function calculateVWAP(candles, period = 24) {
  const slice = candles.slice(-period);
  
  let cumVolPrice = 0;
  let cumVol = 0;

  for (const candle of slice) {
    const [time, open, high, low, close, volume] = candle;
    const typicalPrice = (high + low + close) / 3;
    
    cumVolPrice += typicalPrice * volume;
    cumVol += volume;
  }

  return cumVolPrice / cumVol;
}

module.exports = {
  calculateSMA,
  calculateEMA,
  calculateRSI,
  calculateBollinger,
  calculateVWAP
};
```

## Testing Instructions
Create a test script `test_indicators.js`:

```javascript
const { calculateRSI, calculateBollinger } = require('./src/utils/indicators');

// Mock Data
const closes = [100, 102, 104, 103, 102, 101, 100, 99, 98, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106];

console.log('RSI:', calculateRSI(closes, 14));
console.log('Bollinger:', calculateBollinger(closes, 5, 2));
```
