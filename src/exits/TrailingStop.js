/**
 * @fileoverview Tier 2 Logic: Dynamic Trailing Stop
 * Logic:
 * 1. Track High Water Mark (Highest price since entry)
 * 2. Calculate dynamic trail distance based on ATR (or fixed %)
 * 3. Signal exit if price drops below HWM - Trail
 */

import { BULLET_CONFIG } from '../config/bulletConfig.js';
import { calculateATR } from '../utils/indicators.js';

export default {
    /**
     * Check if trailing stop is hit
     * @param {Object} context - { trade, coin, market }
     * @returns {Promise<Object>} { action: 'SELL' | 'HOLD', reason }
     */
    async check(context) {
        const { trade, coin } = context;
        const currentPrice = coin.price;
        const hwm = trade.highWaterMark || trade.entryPrice;

        // 1. Update High Water Mark in DB (caller handles the actual update)
        // We just use the logic here. If Price > HWM, we hold (and caller updates HWM).
        if (currentPrice > hwm) {
            // New high - definitely HOLD
            return { action: 'HOLD', updateHWM: currentPrice };
        }

        // 2. Calculate Stop Distance
        // Preferred: Dynamic ATR-based trail
        let trailPercent = BULLET_CONFIG.STOP_LOSS.DEFAULT_PERCENT;

        // If we have candle data, calculate local ATR for tighter trailing?
        // For simplicity/speed, we use the config or stored trade setting
        // Smart logic: Tighten trail as profit increases
        const profitPercent = (hwm - trade.entryPrice) / trade.entryPrice;

        if (profitPercent > 0.05) { // Up 5%
            trailPercent = 0.015;     // Tighten to 1.5%
        } else if (profitPercent > 0.025) { // Up 2.5%
            trailPercent = 0.025;     // 2.5% trail
        }

        // 3. Check Hit
        const stopPrice = hwm * (1 - trailPercent);

        if (currentPrice <= stopPrice) {
            return {
                action: 'SELL',
                reason: `Price ($${currentPrice}) hit trailing stop ($${stopPrice.toFixed(2)}). Peak: $${hwm}, Drop: ${(trailPercent * 100).toFixed(1)}%`
            };
        }

        return { action: 'HOLD', stopPrice };
    }
};
