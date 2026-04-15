/**
 * @fileoverview Strategy 3: RSI Divergence
 * Max Score: 30 points
 * 
 * Logic: Spot mismatches between Price and RSI (Divergences).
 * Confluence: Multi-timeframe alignment
 */

export default {
    /**
     * Evaluate coin for RSI divergence
     * @param {Object} coin - Analyzed coin data
     * @returns {Object} { name, score, signals }
     */
    async evaluate(coin) {
        let score = 0;
        const signals = [];

        // Note: Divergence detection usually happens in Data Layer or Indicators
        // Here we consume the pre-calculated flag
        const divergence = coin.indicators.divergence4h || 'NONE';

        // 1. Bullish Divergence (0-12 pts)
        if (divergence === 'BULLISH') {
            score += 12;
            signals.push('🔥 4H Bullish Divergence detected');
        } else if (divergence === 'HIDDEN_BULLISH') {
            score += 8;
            signals.push('Hidden Bullish Divergence');
        }

        // 2. Daily Oversold + 4H Recovery (0-8 pts)
        // Daily is beat down, but 4H is starting to turn up
        const rsiDaily = coin.indicators.rsiDaily;
        const rsi4h = coin.indicators.rsi4h;

        if (rsiDaily < 35 && rsi4h > 35 && rsi4h < 50) {
            score += 8;
            signals.push('Daily oversold + 4H recovering');
        }

        // 3. Triple Timeframe Alignment (0-6 pts)
        // All timeframes synchronized in oversold territory
        const rsi1h = coin.indicators.rsi1h;
        if (rsi1h < 35 && rsi4h < 40 && rsiDaily < 45) {
            score += 6;
            signals.push('Multi-timeframe oversold alignment');
        }

        // 4. RSI Momentum (0-4 pts)
        // RSI rising fast
        if (coin.prevRsi1h && rsi1h > coin.prevRsi1h + 8) {
            score += 4;
            signals.push('Strong RSI momentum surge');
        }

        return {
            name: 'RSIDivergence',
            score: Math.min(score, 30),
            signals
        };
    }
};
