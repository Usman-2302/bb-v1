/**
 * @fileoverview Master Scoring Engine
 * Aggregates scores from all 4 strategies, applies confluence bonuses,
 * and determines the final recommendation based on market regime.
 */

import BollingerMeanReversion from '../strategies/BollingerMeanReversion.js';
import VolumeWeightedMomentum from '../strategies/VolumeWeightedMomentum.js';
import RSIDivergence from '../strategies/RSIDivergence.js';
import SupportResistance from '../strategies/SupportResistance.js';

export class ScoringEngine {
    constructor(marketState) {
        this.marketState = marketState; // Access to regime, fear/greed
    }

    /**
     * Calculate score for a coin
     * @param {Object} coin - Analyzed coin
     * @returns {Promise<Object>} Scoring result
     */
    async calculateScore(coin) {
        // 1. Run all strategies in parallel
        const [bollinger, volume, rsi, support] = await Promise.all([
            BollingerMeanReversion.evaluate(coin),
            VolumeWeightedMomentum.evaluate(coin),
            RSIDivergence.evaluate(coin),
            SupportResistance.evaluate(coin)
        ]);

        // 2. Sentiment Bonus (0-10 pts)
        const sentiment = this.calculateSentimentScore(this.marketState.fearGreedIndex);

        // 3. Base Score
        const baseScore = bollinger.score + volume.score + rsi.score + support.score + sentiment.score;

        // 4. Confluence Bonuses (Max 10 pts)
        const confluence = this.calculateConfluence({ bollinger, volume, rsi, support }, coin);

        const regime = this.detectRegime(coin);
        const regimeAdjustments = this.calculateRegimeAdjustments(regime, coin);

        // 5. Final Score
        const totalScore = Math.max(0, Math.min(100, baseScore + confluence.points + regimeAdjustments.points));

        // 6. Recommendation
        const threshold = this.getThreshold(regime);
        const action = totalScore >= threshold ? 'BUY' : 'WAIT';

        return {
            symbol: coin.symbol,
            totalScore,
            action,
            threshold,
            regime,
            breakdown: {
                bollinger: bollinger.score,
                volume: volume.score,
                rsi: rsi.score,
                support: support.score,
                sentiment: sentiment.score,
                confluence: confluence.points,
                regimeAdjustment: regimeAdjustments.points
            },
            signals: [
                ...bollinger.signals,
                ...volume.signals,
                ...rsi.signals,
                ...support.signals,
                ...sentiment.signals,
                ...confluence.reasons,
                ...regimeAdjustments.reasons
            ]
        };
    }

    calculateSentimentScore(fearGreed) {
        // Contrarian: Buy Fear
        let score = 0;
        const signals = [];

        // Safety check
        if (fearGreed === undefined || fearGreed === null) return { score, signals };

        if (fearGreed < 15) {
            score = 10;
            signals.push(`Extreme Fear (${fearGreed}) - Contrarian Buy`);
        } else if (fearGreed < 25) {
            score = 8;
            signals.push(`Fear (${fearGreed}) - Contrarian Buy`);
        } else if (fearGreed > 75) {
            score = -5; // Penalty for greed
            signals.push(`Extreme Greed (${fearGreed}) - Caution`);
        }

        return { score, signals };
    }

    calculateConfluence(results, coin) {
        let points = 0;
        const reasons = [];

        // Helper checks
        const hasDivergence = results.rsi.signals.some(s => s.toLowerCase().includes('divergence'));
        const highVolume = results.volume.score >= 10;
        const atSupport = results.support.score >= 4;
        const oversold = results.bollinger.score >= 7;

        // Setup 1: Divergence + High Volume (Strong Reversal)
        if (hasDivergence && highVolume) {
            points += 6;
            reasons.push('🔥 Confluence: RSI Divergence + Volume Surge');
        }

        // Setup 2: Oversold + Support (Safe Entry)
        if (oversold && atSupport) {
            points += 4;
            reasons.push('✅ Confluence: Oversold at Support Zone');
        }

        return {
            points: Math.min(points, 10),
            reasons
        };
    }

    detectRegime(coin) {
        if (!coin || !coin.indicators || !coin.indicators.ema200) return this.marketState?.regime || 'ranging';

        const price = coin.price;
        const ema200 = coin.indicators.ema200;
        const rsi = coin.indicators.rsi4h || 50;

        if (price > ema200 * 1.02 && rsi > 40) return 'bull';
        if (price < ema200 * 0.98 && rsi < 30) return 'bear';
        return 'ranging';
    }

    calculateRegimeAdjustments(regime, coin, confluenceBonus = 15) {
        let points = 0;
        const reasons = [];

        if (!coin || !coin.indicators || !coin.indicators.ema200) return { points, reasons };

        const price = coin.price;
        const ema200 = coin.indicators.ema200;
        const rsi = coin.indicators.rsi4h || 50;
        const bb = coin.indicators.bollinger;
        const isExtremeMeanReversion = rsi < 25 && bb && bb.percentB < 5;

        // Soft Gate: EMA200
        if (price < ema200) {
            if (isExtremeMeanReversion) {
                points += confluenceBonus;
                reasons.push(`🔥 Confluence Override: Deep Oversold Mean-Reversion (+${confluenceBonus})`);
            } else {
                if (regime === 'bull') {
                    points -= 10;
                    reasons.push('⚠️ Price below EMA200 in Bull Market (Soft Penalty)');
                } else if (regime === 'bear') {
                    points -= 15;
                    reasons.push('⚠️ Price below EMA200 in Bear Market (Strong Penalty)');
                } else {
                    points -= 5;
                    reasons.push('⚠️ Price below EMA200 in Ranging Market (Minor Penalty)');
                }
            }
        }

        return { points, reasons };
    }

    getThreshold(regime) {
        // Dynamic Thresholds for Backtest 2.0
        switch (regime) {
            case 'bull': return 25; // Lower bar in bull markets
            case 'bear': return 55; // High bar in bear markets (requires extreme confluence)
            default: return 45;     // Normal/Sideways
        }
    }
}

export default ScoringEngine;
