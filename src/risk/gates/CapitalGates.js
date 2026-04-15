/**
 * @fileoverview Capital Resource Gates
 * Checks if the portfolio has enough "fuel" and safety buffer to take a trade.
 */

import { CORE_CONSTANTS } from '../../config/constants.js';
import { BULLET_CONFIG } from '../../config/bulletConfig.js';

/**
 * Gate 4: Portfolio Heat
 * Prevent overexposure (Max 8% total risk)
 * @param {Object} portfolioState - Current portfolio state
 * @returns {Object} pass/fail result
 */
export function checkHeat(portfolioState) {
    const MAX_HEAT = CORE_CONSTANTS.MAX_PORTFOLIO_HEAT || 0.08;
    const currentHeat = portfolioState.totalRiskExposure / portfolioState.totalCapital;

    if (currentHeat >= MAX_HEAT) {
        return {
            passed: false,
            gate: 'PortfolioHeat',
            reason: `Heat ${(currentHeat * 100).toFixed(1)}% exceeds limit ${(MAX_HEAT * 100)}%`
        };
    }

    return {
        passed: true,
        warning: currentHeat > (MAX_HEAT * 0.75) ? 'High Portfolio Heat' : null
    };
}

/**
 * Gate 5: Bullet Availability
 * Ensure we haven't used all our "ammo"
 * @param {Object} portfolioState - Current portfolio state
 * @returns {Object} pass/fail result
 */
export function checkBullets(portfolioState) {
    // Allow at least 1 bullet if below max
    if (portfolioState.activePositions >= portfolioState.maxBullets) {
        return {
            passed: false,
            gate: 'BulletAvailability',
            reason: `All ${portfolioState.maxBullets} bullets active`
        };
    }

    // Specific hard cap check
    if (portfolioState.activePositions >= BULLET_CONFIG.MAX_CONCURRENT) {
        return {
            passed: false,
            gate: 'BulletAvailability',
            reason: `Hard cap of ${BULLET_CONFIG.MAX_CONCURRENT} bullets reached`
        };
    }

    return { passed: true };
}

/**
 * Gate 11: Daily Loss Limit
 * Stop trading if we lost too much today
 * @param {Object} portfolioState - Current portfolio state
 * @returns {Object} pass/fail result
 */
export function checkDailyLoss(portfolioState) {
    const MAX_LOSS = CORE_CONSTANTS.MAX_DAILY_LOSS || 0.02;
    const dailyLossPercent = Math.abs(portfolioState.dailyLoss) / portfolioState.dailyStartBalance;

    // Check if loss is negative (meaning we actually lost money)
    if (portfolioState.dailyLoss < 0 && dailyLossPercent >= MAX_LOSS) {
        return {
            passed: false,
            gate: 'DailyLoss',
            reason: `Daily loss ${(dailyLossPercent * 100).toFixed(1)}% exceeds limit ${(MAX_LOSS * 100)}%`
        };
    }

    return { passed: true };
}

export default {
    checkHeat,
    checkBullets,
    checkDailyLoss
};
