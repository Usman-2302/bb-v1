/**
 * @fileoverview Master Risk Manager
 * Aggregates Heat, Time, and Market risks to approve/reject trades and calculate sizing.
 */

import HeatManager from './HeatManager.js';
// We reuse SafetyGate checks implicitly or explicitly
import { CORE_CONSTANTS } from '../config/constants.js';

class RiskManager {
    /**
     * @param {Object} portfolioState 
     * @param {Object} marketState 
     */
    constructor(portfolioState, marketState) {
        this.portfolio = portfolioState;
        this.market = marketState;

        this.heatManager = new HeatManager(portfolioState);
    }

    /**
     * Evaluate if a potential entry is safe and determine sizing
     * @param {Object} candidateCoin
     * @returns {Promise<Object>} { approved: boolean, reason?, adjustments? }
     */
    async evaluateEntryRisk(candidateCoin) {
        const { currentPrice, symbol } = candidateCoin;

        // 1. Heat Check
        // Estimate Risk: Bullet Size * Stop Loss %
        // We assume standard bullet size if not provided
        const bulletSize = this.portfolio.bulletSize || 100; // fallback
        const estimatedStopPercent = this.calculateDynamicStop(candidateCoin);
        const estimatedRiskAmount = bulletSize * estimatedStopPercent;

        const heatCheck = this.heatManager.checkHeat(estimatedRiskAmount);
        if (!heatCheck.passed) {
            return { approved: false, reason: heatCheck.reason };
        }

        // 2. Daily Loss Cap
        if (this.portfolio.dailyLossPercent && this.portfolio.dailyLossPercent >= CORE_CONSTANTS.MAX_DAILY_LOSS) {
            return { approved: false, reason: 'Daily loss limit hit' };
        }

        // 3. Calculate Sizing Adjustments
        const sizeMultiplier = this.calculateSizeMultiplier();

        return {
            approved: true,
            adjustments: {
                sizeMultiplier,
                stopLossPercent: estimatedStopPercent,
                riskAmount: estimatedRiskAmount,
                projectedHeat: heatCheck.newHeat
            }
        };
    }

    calculateSizeMultiplier() {
        let multiplier = 1.0;

        // Reduce size in volatile markets
        if (this.market.regime === 'volatile') multiplier *= 0.6;
        if (this.market.regime === 'bear') multiplier *= 0.4;

        // Weekend adjustment (Mock logic for time)
        const day = new Date().getDay();
        if (day === 0 || day === 6) multiplier *= 0.7; // Lower size on weekends

        return Number(multiplier.toFixed(2));
    }

    calculateDynamicStop(coin) {
        // If indicators are pre-calculated
        const atr = coin.indicators && coin.indicators.atr ? coin.indicators.atr : 0;
        const price = coin.price || coin.currentPrice;

        if (!atr || !price) return 0.05; // Default 5%

        // Standard: 2x ATR
        let stopPercent = (atr * 2) / price;

        // Hard Bounds: Min 2%, Max 8%
        if (stopPercent < 0.02) stopPercent = 0.02;
        if (stopPercent > 0.08) stopPercent = 0.08;

        return Number(stopPercent.toFixed(4));
    }
}

export default RiskManager;
