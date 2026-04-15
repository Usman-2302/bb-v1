/**
 * @fileoverview Strategy 2: Volume Weighted Momentum (RVOL)
 * Max Score: 20 points
 * 
 * Logic: Follow strong volume moves, assuming smart money accumulation.
 * Confluence: Price vs VWAP, Volume Trend, Low Vol Pullbacks
 */

export default {
    /**
     * Evaluate coin for volume momentum
     * @param {Object} coin - Analyzed coin data
     * @returns {Object} { name, score, signals }
     */
    async evaluate(coin) {
        let score = 0;
        const signals = [];

        const volAvg30d = coin.volumeAvg30d || 1; // Prevent div by zero

        // 1. Volume Surge (0-8 pts)
        const volRatio = coin.volume24h / volAvg30d;

        if (volRatio > 2.5) {
            score += 8;
            signals.push(`Massive accumulation (${volRatio.toFixed(1)}x)`);
        } else if (volRatio > 2.0) {
            score += 6;
            signals.push(`Strong accumulation (${volRatio.toFixed(1)}x)`);
        } else if (volRatio > 1.5) {
            score += 4;
            signals.push(`High volume (${volRatio.toFixed(1)}x)`);
        }

        // 2. Price vs VWAP (0-5 pts)
        // Price slightly below VWAP in uptrend is a discount
        const vwap = coin.indicators.vwap;
        if (vwap) {
            const vwapDiff = ((coin.price - vwap) / vwap) * 100;

            if (vwapDiff > -2 && vwapDiff < 1) {
                score += 5;
                signals.push('Price near/above VWAP (Bullish)');
            } else if (vwapDiff < -2 && vwapDiff > -5) {
                score += 3;
                signals.push('Price below VWAP recovery zone');
            }
        }

        // 3. Volume Trend (0-4 pts)
        // Short term volume growing vs long term
        if (coin.volumeAvg7d > volAvg30d * 1.3) {
            score += 4;
            signals.push('Growing interest (7d > 30d vol)');
        }

        // 4. Low Volume Pullback (0-3 pts)
        // Price drops but volume dries up = correction, not reversal
        if (coin.priceChange24h < -3 && volRatio < 0.9) {
            score += 3;
            signals.push('Healthy pullback on low volume');
        }

        return {
            name: 'VolumeWeightedMomentum',
            score: Math.min(score, 20),
            signals
        };
    }
};
