/**
 * @fileoverview Strategy 4: Support & Resistance Zones
 * Max Score: 15 points
 * 
 * Logic: Price bounces at key historical levels (Yesterday Low, Weekly Low, Round Numbers).
 */

export default {
    /**
     * Evaluate coin for S/R bounces
     * @param {Object} coin - Analyzed coin data
     * @returns {Object} { name, score, signals }
     */
    async evaluate(coin) {
        let score = 0;
        const signals = [];
        const price = coin.price;

        // Safety check for data availability
        if (!coin.candlesDaily || coin.candlesDaily.length < 7) {
            return { name: 'SupportResistance', score: 0, signals: [] };
        }

        // 1. Yesterday's Low (0-6 pts)
        // Buying exactly at yesterday's low is often a good local bottom
        const yesterdaysCandle = coin.candlesDaily[coin.candlesDaily.length - 2];
        const yLow = yesterdaysCandle ? yesterdaysCandle[3] : null; // [t,o,h,l,c,v]

        if (yLow) {
            const distYLow = Math.abs((price - yLow) / yLow) * 100;

            if (distYLow < 0.8) {
                score += 6;
                signals.push(`Sniper entry at yesterday low $${yLow}`);
            } else if (distYLow < 1.8) {
                score += 4;
                signals.push(`Near yesterday low $${yLow}`);
            }
        }

        // 2. Weekly Low (0-6 pts)
        // Lowest low of last 7 days
        let weeklyLow = Infinity;
        for (let i = 1; i <= 7; i++) {
            const c = coin.candlesDaily[coin.candlesDaily.length - i];
            if (c && c[3] < weeklyLow) weeklyLow = c[3];
        }

        if (weeklyLow !== Infinity) {
            const distWLow = Math.abs((price - weeklyLow) / weeklyLow) * 100;
            if (distWLow < 1.0) {
                score += 6;
                signals.push(`At 7-day low $${weeklyLow}`);
                // Note: Capped at 15 total, so overlapping signals just add up quickly
            }
        }

        // 3. Psychological Levels (0-3 pts)
        // Humans love round numbers like $100, $0.50, $1000
        const roundLevels = [1, 10, 50, 100, 500, 1000, 10000, 50000];
        for (const level of roundLevels) {
            // Check if price is within 0.5% of a round number
            const dist = Math.abs((price - level) / level) * 100;
            if (dist < 0.5) {
                score += 3;
                signals.push(`Psychological level $${level}`);
                break;
            }
        }

        return {
            name: 'SupportResistance',
            score: Math.min(score, 15),
            signals
        };
    }
};
