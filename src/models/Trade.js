/**
 * @fileoverview Trade Schema - Tracks lifecycle of a trade
 */

import mongoose from 'mongoose';
import { TRADE_STATUS, EXIT_REASON } from '../config/enums.js';

const TradeSchema = new mongoose.Schema({
    symbol: { type: String, required: true, index: true },
    status: { type: String, enum: Object.values(TRADE_STATUS), default: TRADE_STATUS.OPEN },

    // Entry Data
    entryPrice: { type: Number, required: true },
    quantity: { type: Number, required: true },
    entryTime: { type: Date, default: Date.now },
    entryScore: Number,
    entrySignals: [String],

    // Exit Indicators (Tier 2/3)
    stopLossPrice: Number,
    highWaterMark: Number, // For trailing stops

    // Exit Data
    exitPrice: Number,
    exitTime: Date,
    exitReason: { type: String, enum: Object.values(EXIT_REASON) },

    // Performance
    pnl: Number,
    pnlPercent: Number,
    fees: Number,

    bulletId: Number
});

export default mongoose.model('Trade', TradeSchema);
