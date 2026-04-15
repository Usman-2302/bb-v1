/**
 * @fileoverview Strategy 1: Bollinger Mean Reversion
 * Max Score: 25 points
 * 
 * Logic: Buy when price is significantly oversold relative to Bollinger Bands.
 * Confluence: RSI, Band Squeeze, Volume
 */

export default {
    /**
     * Evaluate coin for mean reversion opportunity
     * @param {Object} coin - Analyzed coin data
     * @returns {Object} { name, score, signals }
     */
    async evaluate(coin) {
        const bb = coin.indicators.bollinger;
        const price = coin.price;

        // Safety check: Needs BB data
        if (!bb) return { name: 'BollingerMeanReversion', score: 0, signals: [] };

        let score = 0;
        const signals = [];

        // 1. Position in Band (0-10 pts)
        // percentB: 0 = Lower, 100 = Upper
        const bbp = bb.percentB;

        if (bbp < 5) {
            score += 10;
            signals.push(`Extreme oversold (BBP: ${bbp.toFixed(1)}%)`);
        } else if (bbp < 15) {
            score += 7;
            signals.push(`Deep oversold (BBP: ${bbp.toFixed(1)}%)`);
        } else if (bbp < 25) {
            score += 4;
            signals.push(`Oversold (BBP: ${bbp.toFixed(1)}%)`);
        }

        // 2. Band Squeeze (0-5 pts)
        // Low bandwidth implies impending move
        if (bb.bandwidth < 12) {
            score += 5;
            signals.push(`Tight squeeze (${bb.bandwidth.toFixed(1)}%)`);
        } else if (bb.bandwidth < 18) {
            score += 3;
            signals.push(`Moderate squeeze (${bb.bandwidth.toFixed(1)}%)`);
        }

        // 3. RSI Confirmation (0-5 pts)
        const rsi = coin.indicators.rsi4h;
        if (rsi > 25 && rsi < 35) {
            score += 5;
            signals.push('RSI confirms oversold but not crash (25-35)');
        } else if (rsi < 40) {
            score += 3;
            signals.push('RSI mildly oversold (<40)');
        }

        // 4. Volume Spike (0-5 pts)
        const volRatio = coin.volume24h / coin.volumeAvg30d;
        if (volRatio > 1.8) {
            score += 5;
            signals.push(`High volume spike (${volRatio.toFixed(2)}x)`);
        } else if (volRatio > 1.3) {
            score += 3;
            signals.push(`Elevated volume (${volRatio.toFixed(2)}x)`);
        }

        return {
            name: 'BollingerMeanReversion',
            score: Math.min(score, 25), // Cap at max
            signals
        };
    }
};
