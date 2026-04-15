/**
 * @fileoverview Safety Gate Manager
 * The central authority that runs all 12 checks.
 * Fail-Safe: If any gate fails, the trade is blocked.
 */

import { warn, info } from '../services/LoggerService.js';
import CapitalGates from './gates/CapitalGates.js';
import MarketGates from './gates/MarketGates.js';
import AssetGates from './gates/AssetGates.js';

class SafetyGateManager {
    constructor(marketState, portfolioState) {
        this.marketState = marketState;       // { regime, btcData, fearGreed }
        this.portfolioState = portfolioState; // { capital, activePositions, dailyLoss, ... }

        // Map of symbol -> timestamp (cooldown expiration)
        // In a real app, this should be in Redis or DB
        this.cooldowns = {};
    }

    /**
     * Run all 12 safety gates
     * @param {Object} coin - The candidate coin
     * @param {number} score - The entry score
     * @returns {Promise<Object>} result - { passed: boolean, reason: string }
     */
    async checkAllGates(coin, score) {
        // Define checks as closures to pass necessary state
        const checks = [
            // 1. HARD GATE: EMA Trend
            () => MarketGates.checkTrend(coin),

            // 2. Resource Gates
            () => CapitalGates.checkBullets(this.portfolioState),
            () => CapitalGates.checkHeat(this.portfolioState),
            () => CapitalGates.checkDailyLoss(this.portfolioState),

            // 3. Asset Specific
            () => AssetGates.checkDuplicates(this.portfolioState, coin.symbol),
            () => AssetGates.checkCooldown(coin.symbol, this.cooldowns),
            () => AssetGates.checkCorrelation(this.portfolioState, coin.symbol),

            // 4. Market Environment
            () => MarketGates.checkBTCStability(this.marketState.btcData),
            () => MarketGates.checkMarketRegime(this.marketState.regime, score),
            () => MarketGates.checkTimeRisk(),
            () => MarketGates.checkEventRisk(),

            // 5. Execution (Slippage)
            // Estimate size: Bullet Size from config or default 500
            () => AssetGates.checkSlippage(coin.orderBook, this.portfolioState.bulletSize || 100)
        ];

        const logs = [];

        // Execute sequentially for fail-fast efficiency
        for (const check of checks) {
            // Some checks might be async in future (e.g. DB calls)
            const result = await Promise.resolve(check());

            if (!result.passed) {
                warn(`⛔ Safety Gate Blocked: ${result.reason}`, {
                    gate: result.gate,
                    symbol: coin.symbol
                });

                return {
                    passed: false,
                    failedGate: result.gate,
                    reason: result.reason
                };
            }

            if (result.warning) logs.push(`⚠️ ${result.warning}`);
        }

        // All passed
        return {
            passed: true,
            warnings: logs,
            reason: 'All 12 Safety Gates Passed'
        };
    }

    /**
     * Add a coin to cooldown list (e.g. after a stop loss)
     * @param {string} symbol 
     * @param {number} durationMs 
     */
    addCooldown(symbol, durationMs) {
        this.cooldowns[symbol] = Date.now() + durationMs;
        info(`🧊 ${symbol} added to cooldown for ${durationMs / 60000} mins`);
    }
}

export default SafetyGateManager;
