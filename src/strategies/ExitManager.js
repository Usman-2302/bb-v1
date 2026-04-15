/**
 * @fileoverview Master Exit Manager
 * Loops through trades and applies the 4-Tier Exit Strategy
 */

import TrailingStop from '../exits/TrailingStop.js';
import HardStops from '../exits/HardStops.js';
import Emergency from '../exits/Emergency.js';

class ExitManager {
    constructor(marketState) {
        this.marketState = marketState;
    }

    /**
     * Evaluate a single trade for exit conditions
     * @param {Object} trade - The open trade document
     * @param {Object} currentCoinData - Real-time price/indicators
     * @returns {Promise<Object>} { action: 'SELL' | 'PARTIAL' | 'HOLD', reason }
     */
    async evaluateExit(trade, currentCoinData) {
        const context = { trade, coin: currentCoinData, market: this.marketState };

        // PRIORITY 1: Emergency Protocols (Tier 4)
        // FASTEST check. If BTC crashes, dump immediately.
        const emergency = Emergency.check(context);
        if (emergency.action === 'SELL') {
            return { action: 'SELL', reason: `EMERGENCY: ${emergency.reason}` };
        }

        // PRIORITY 2: Hard Stops (Tier 3)
        const hardStop = HardStops.check(context);
        if (hardStop.action === 'SELL') {
            return { action: 'SELL', reason: `HARD STOP: ${hardStop.reason}` };
        }

        // PRIORITY 3: Trailing Stops (Tier 2)
        const trailing = await TrailingStop.check(context);
        if (trailing.action === 'SELL') {
            return { action: 'SELL', reason: `TRAILING STOP: ${trailing.reason}` };
        }

        // Update HWM if needed (Caller should save this to DB)
        if (trailing.updateHWM) {
            // Return special/info status so main loop can update DB without selling
            // We don't return 'HOLD' directly if there is a state change needed
            return { action: 'UPDATE_HWM', newHigh: trailing.updateHWM };
        }

        // PRIORITY 4: Partial Exits (Tier 1)
        const partial = this.checkPartialExit(context);
        if (partial.action === 'PARTIAL_SELL') {
            return {
                action: 'PARTIAL',
                amount: partial.amount,
                reason: 'Target 1 Hit'
            };
        }

        return { action: 'HOLD', reason: 'No exit conditions met' };
    }

    checkPartialExit(ctx) {
        const { trade, coin } = ctx;

        // Only if allowed for this position size
        // trade.partialsAllowed boolean should be set by BulletManager at entry
        if (!trade.partialsAllowed || trade.partialTaken) return { action: 'HOLD' };

        const profit = (coin.price - trade.entryPrice) / trade.entryPrice;
        const standardTarget = 0.025; // 2.5%

        if (profit >= standardTarget) {
            return { action: 'PARTIAL_SELL', amount: 0.3 }; // Sell 30%
        }

        return { action: 'HOLD' };
    }
}

export default ExitManager;
