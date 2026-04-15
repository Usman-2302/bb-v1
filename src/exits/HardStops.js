/**
 * @fileoverview Tier 3 Logic: Hard Safety Stops
 * Logic:
 * 1. Fixed Stop Loss (Price < Entry * (1 - Stop%))
 * 2. Time Stop (Close if stagnant for X hours)
 */

export default {
    /**
     * Check hard stops
     * @param {Object} context - { trade, coin }
     * @returns {Object} { action: 'SELL' | 'HOLD', reason }
     */
    check(context) {
        const { trade, coin } = context;
        const currentPrice = coin.price;

        // 1. Initial Stop Loss
        // trade.stopLossPrice should be set at entry
        if (trade.stopLossPrice && currentPrice <= trade.stopLossPrice) {
            return {
                action: 'SELL',
                reason: `Hit Hard Stop Loss at $${trade.stopLossPrice}`
            };
        }

        // 2. Time Stop (Optional - e.g. 72 hours max hold)
        const MAX_HOLD_HOURS = 72;
        const diffMs = Date.now() - new Date(trade.entryTime).getTime();
        const diffHours = diffMs / (1000 * 60 * 60);

        if (diffHours > MAX_HOLD_HOURS) {
            // Only close if not in profit? Or just recycle capital?
            return {
                action: 'SELL',
                reason: `Time limit reached (${MAX_HOLD_HOURS}h)`
            };
        }

        return { action: 'HOLD' };
    }
};
