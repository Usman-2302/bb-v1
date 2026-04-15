/**
 * @fileoverview Tier 4 Logic: Emergency Protocols
 * Logic:
 * 1. BTC Crash Dump (If BTC drops > 2% in 5 min, sell alts)
 * 2. Exchange Disconnect (Handled elsewhere, but could be triggered here)
 */

export default {
    /**
     * Check emergency conditions
     * @param {Object} context - { market }
     * @returns {Object} { action: 'SELL' | 'HOLD', reason }
     */
    check(context) {
        const { market } = context;

        // 1. BTC Crash Protection
        if (market && market.btcData) {
            const btcDrop = market.btcData.change5m || 0;
            if (btcDrop < -2.0) { // -2% candle is massive for 5m
                return {
                    action: 'SELL',
                    reason: `BTC Crash Protocol: Dropped ${btcDrop}% in 5m`
                };
            }
        }

        return { action: 'HOLD' };
    }
};
