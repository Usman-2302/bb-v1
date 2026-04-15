/**
 * @fileoverview HeatManager - Portfolio Risk Calculation
 * Handles Layer 2 (Max Heat) and Layer 3 (Correlation)
 */

import { CORE_CONSTANTS } from '../config/constants.js';

class HeatManager {
    constructor(portfolioState) {
        this.portfolio = portfolioState;
        // portfolioState expected structure:
        // {
        //   totalCapital: number,
        //   positions: [ { symbol, size, correlationId? } ],
        //   totalRiskExposure: number
        // }
    }

    /**
     * Check if adding a new position exceeds max portfolio heat
     * @param {number} positionRisk - Risk amount in USD (e.g., bulletSize * stopLoss%)
     * @returns {Object} result
     */
    checkHeat(positionRisk) {
        const currentHeat = this.portfolio.totalRiskExposure / this.portfolio.totalCapital;
        const additionalHeat = positionRisk / this.portfolio.totalCapital;
        const newHeat = currentHeat + additionalHeat;

        const MAX_HEAT = CORE_CONSTANTS.MAX_PORTFOLIO_HEAT || 0.08;

        if (newHeat > MAX_HEAT) {
            return {
                passed: false,
                gate: 'PortfolioHeat',
                reason: `New heat ${(newHeat * 100).toFixed(2)}% > Limit ${(MAX_HEAT * 100)}%`
            };
        }

        return { passed: true, newHeat };
    }

    /**
     * Check asset correlation
     * @param {string} symbol - New asset symbol
     * @param {string} category - Asset category (e.g. 'DEFI', 'L1')
     * @returns {Object} result
     */
    checkCorrelation(symbol, category = 'UNKNOWN') {
        const CORRELATION_LIMIT = 3; // Max assets in same category

        // 1. Symbol check (Duplicate) - handled by Safety Gates usually, but good to have
        if (this.portfolio.positions.some(p => p.symbol === symbol)) {
            return { passed: false, reason: 'Duplicate symbol' };
        }

        // 2. Category/Sector correlation
        if (category !== 'UNKNOWN') {
            const sameCategory = this.portfolio.positions.filter(p => p.category === category);
            if (sameCategory.length >= CORRELATION_LIMIT) {
                return {
                    passed: false,
                    gate: 'Correlation',
                    reason: `Too many assets in ${category} (${sameCategory.length})`
                };
            }
        }

        return { passed: true };
    }
}

export default HeatManager;
