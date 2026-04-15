/**
 * @fileoverview Market State Schema - Singleton for global system state
 */

import mongoose from 'mongoose';
import { MARKET_REGIME } from '../config/enums.js';

const MarketStateSchema = new mongoose.Schema({
    _id: { type: String, default: 'GLOBAL' }, // Singleton

    regime: { type: String, enum: Object.values(MARKET_REGIME), default: MARKET_REGIME.SIDEWAYS },
    btcTrend: String, // 'UP', 'DOWN'
    fearGreedIndex: Number,

    // Portfolio State
    totalCapital: Number,
    availableCapital: Number,
    activeBullets: { type: Number, default: 0 },

    // Daily Caps
    dailyStartBalance: Number,
    dailyLoss: { type: Number, default: 0 },
    isTradingPaused: { type: Boolean, default: false },

    lastUpdated: { type: Date, default: Date.now }
});

export default mongoose.model('MarketState', MarketStateSchema);
