/**
 * @fileoverview Market Environment Gates
 * Checks if the external market conditions are safe for trading.
 */

import { MARKET_REGIME } from '../../config/enums.js';

/**
 * Gate 1: EMA Trend Filter (HARD GATE)
 * @param {Object} coin - Candidate coin
 * @returns {Object} pass/fail result
 */
export function checkTrend(coin) {
    const price = coin.price;
    const ema200 = coin.indicators.ema200;

    // Safety check
    if (!ema200) return { passed: true, warning: 'No EMA200 data' };

    // Primary Rule: Price > EMA200 (Long only system)
    if (price < ema200) {
        // Exception logic could go here (e.g., massive oversold bounce)
        // For now, strict rule
        return {
            passed: false,
            gate: 'EMATrend',
            reason: `Price $${price} below EMA200 $${ema200} (Downtrend)`
        };
    }

    return { passed: true };
}

/**
 * Gate 3: BTC Stability
 * If Bitcoin (the king) is sneezing, alts get a cold.
 * @param {Object} btcData - { change5m, price }
 * @returns {Object} pass/fail result
 */
export function checkBTCStability(btcData) {
    if (!btcData) return { passed: true, warning: 'No BTC data' };

    const change5m = btcData.change5m || 0; // Percent change last 5 min

    if (Math.abs(change5m) > 1.5) {
        return {
            passed: false,
            gate: 'BTCStability',
            reason: `BTC volatile (${change5m > 0 ? '+' : ''}${change5m.toFixed(2)}% in 5m)`
        };
    }
    return { passed: true };
}

/**
 * Gate 8: Market Regime Alignment
 * Ensure signal score is high enough for current regime
 * @param {string} regime - 'bull', 'bear', 'sideways', 'volatile'
 * @param {number} score - Entry score out of 100
 * @returns {Object} pass/fail result
 */
export function checkMarketRegime(regime, score) {
    let requiredScore = 60; // Default

    switch (regime) {
        case MARKET_REGIME.BULL: requiredScore = 55; break;
        case MARKET_REGIME.BEAR: requiredScore = 75; break;
        case MARKET_REGIME.VOLATILE: requiredScore = 70; break;
        case MARKET_REGIME.SIDEWAYS: requiredScore = 60; break;
    }

    if (score < requiredScore) {
        return {
            passed: false,
            gate: 'MarketRegime',
            reason: `Score ${score} below ${regime} requirement (${requiredScore})`
        };
    }

    return { passed: true };
}

/**
 * Gate 9: Event Risk
 * Avoid trading before major news (mock implementation)
 */
export function checkEventRisk() {
    // In real app, check economic calendar API
    return { passed: true };
}

/**
 * Gate 9b: Time Risk
 * Avoid low liquidity hours (e.g. weekend nights) - Optional
 */
export function checkTimeRisk() {
    return { passed: true };
}

export default {
    checkTrend,
    checkBTCStability,
    checkMarketRegime,
    checkEventRisk,
    checkTimeRisk
};
