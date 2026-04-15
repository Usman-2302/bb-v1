/**
 * @fileoverview Position Monitor (MongoDB Version)
 * Background worker that watches open trades and triggers exit logic.
 * Trades are persisted in MongoDB for restart survival.
 */

import ExitManager from '../strategies/ExitManager.js';
import ExchangeService from '../exchange/ExchangeService.js';
import MarketDataProvider from '../providers/MarketDataProvider.js';
import Trade from '../models/Trade.js';
import { sendAlert } from '../interface/TelegramService.js';
import { info, error, warn } from '../services/LoggerService.js';
import { TRADE_STATUS, EXIT_REASON } from '../config/enums.js';

class PositionMonitor {
    constructor() {
        this.isRunning = false;
        this.intervalId = null;
        this.checkIntervalMs = 5000; // 5 seconds

        // Market State (can be loaded from DB via MarketState model)
        this.marketState = {
            regime: 'bull',
            btcChange5m: 0,
            fearGreedIndex: 50
        };

        this.exitManager = new ExitManager(this.marketState);
    }

    /**
     * Start the position monitoring loop
     */
    start() {
        if (this.isRunning) {
            warn('⚠️ PositionMonitor already running');
            return;
        }

        info('👁️ PositionMonitor: Starting (checking every 5s, MongoDB mode)');
        this.isRunning = true;

        // Run immediately, then on interval
        this.runCheck();
        this.intervalId = setInterval(() => this.runCheck(), this.checkIntervalMs);
    }

    /**
     * Stop the position monitoring loop
     */
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.isRunning = false;
        info('🛑 PositionMonitor: Stopped');
    }

    /**
     * Main check loop - evaluates all open trades from MongoDB
     */
    async runCheck() {
        try {
            // Query MongoDB for open trades
            const openTrades = await Trade.find({ status: TRADE_STATUS.OPEN });

            if (openTrades.length === 0) {
                // No open trades, nothing to do (silent)
                return;
            }

            info(`👁️ PositionMonitor: Checking ${openTrades.length} open trade(s)`);

            for (const trade of openTrades) {
                try {
                    await this.evaluateTrade(trade);
                } catch (err) {
                    error(`Error evaluating trade ${trade._id}:`, err.message);
                }
            }
        } catch (err) {
            error('PositionMonitor runCheck error:', err.message);
        }
    }

    /**
     * Evaluate a single trade for exit conditions
     */
    async evaluateTrade(trade) {
        // 1. Get current price
        const currentPrice = await MarketDataProvider.getCurrentPrice(trade.symbol);

        if (!currentPrice) {
            warn(`⚠️ Could not get price for ${trade.symbol}`);
            return;
        }

        // 2. Build coin data object for ExitManager
        const coinData = {
            price: currentPrice,
            symbol: trade.symbol
        };

        // 3. Evaluate exit conditions
        const decision = await this.exitManager.evaluateExit(trade.toObject(), coinData);

        // 4. Act on decision
        switch (decision.action) {
            case 'SELL':
                await this.executeSell(trade, decision.reason);
                break;

            case 'PARTIAL':
                await this.executePartialSell(trade, decision.amount, decision.reason);
                break;

            case 'UPDATE_HWM':
                await this.updateHighWaterMark(trade, decision.newHigh);
                break;

            case 'HOLD':
                // Log current status
                const pnl = ((currentPrice - trade.entryPrice) / trade.entryPrice * 100).toFixed(2);
                info(`   ${trade.symbol}: $${currentPrice.toFixed(4)} | PnL: ${pnl}%`);
                break;
        }
    }

    /**
     * Execute full position sell
     */
    async executeSell(trade, reason) {
        info(`📉 SELLING ${trade.symbol}: ${reason}`);

        try {
            // Execute real sell order
            const order = await ExchangeService.placeMarketSell(trade.symbol, trade.quantity);
            const exitPrice = order.price || order.average || 0;

            // Calculate final PnL
            const pnlPercent = ((exitPrice - trade.entryPrice) / trade.entryPrice * 100);
            const pnl = (exitPrice - trade.entryPrice) * trade.quantity;

            // Update trade in MongoDB
            await Trade.findByIdAndUpdate(trade._id, {
                status: TRADE_STATUS.CLOSED,
                exitPrice: exitPrice,
                exitTime: new Date(),
                exitReason: reason,
                pnl: pnl,
                pnlPercent: pnlPercent
            });

            // Send Telegram alert
            const message = `🔻 *TRADE CLOSED*\n\n` +
                `Symbol: *${trade.symbol}*\n` +
                `Entry: $${trade.entryPrice}\n` +
                `Exit: $${exitPrice}\n` +
                `PnL: *${pnlPercent.toFixed(2)}%*\n` +
                `Reason: ${reason}`;

            await sendAlert(message);
            info(`✅ Sold ${trade.symbol} | PnL: ${pnlPercent.toFixed(2)}%`);

        } catch (err) {
            error(`Failed to sell ${trade.symbol}:`, err.message);
            await sendAlert(`❌ *SELL FAILED*\n${trade.symbol}\nError: ${err.message}`);
        }
    }

    /**
     * Execute partial position sell (30% typically)
     */
    async executePartialSell(trade, percentage, reason) {
        const sellQty = trade.quantity * percentage;
        info(`📉 PARTIAL SELL ${trade.symbol}: ${(percentage * 100).toFixed(0)}%`);

        try {
            const order = await ExchangeService.placeMarketSell(trade.symbol, sellQty);
            const partialPrice = order.price || order.average || 0;

            // Update trade in MongoDB - reduce quantity, mark partial taken
            await Trade.findByIdAndUpdate(trade._id, {
                quantity: trade.quantity - sellQty,
                partialTaken: true
            });

            const message = `💰 *PARTIAL PROFIT TAKEN*\n\n` +
                `Symbol: *${trade.symbol}*\n` +
                `Sold: ${(percentage * 100).toFixed(0)}% at $${partialPrice}\n` +
                `Remaining: ${(trade.quantity - sellQty).toFixed(6)}\n` +
                `Reason: ${reason}`;

            await sendAlert(message);
            info(`✅ Partial sold ${trade.symbol} | ${(percentage * 100).toFixed(0)}%`);

        } catch (err) {
            error(`Failed partial sell ${trade.symbol}:`, err.message);
        }
    }

    /**
     * Update high water mark for trailing stop (persists to DB)
     */
    async updateHighWaterMark(trade, newHigh) {
        await Trade.findByIdAndUpdate(trade._id, {
            highWaterMark: newHigh
        });
        info(`📈 ${trade.symbol} HWM updated: $${newHigh.toFixed(4)}`);
    }

    // ============================================
    // TRADE MANAGEMENT API (MongoDB-backed)
    // ============================================

    /**
     * Add a new trade to monitor (saves to MongoDB)
     * Called after a successful buy order
     */
    async addTrade(tradeData) {
        try {
            const trade = await Trade.create({
                symbol: tradeData.symbol,
                entryPrice: tradeData.entryPrice,
                quantity: tradeData.quantity,
                stopLossPrice: tradeData.stopLoss || tradeData.entryPrice * 0.94,
                highWaterMark: tradeData.entryPrice,
                entryScore: tradeData.entryScore || 0,
                entrySignals: tradeData.entrySignals || [],
                status: TRADE_STATUS.OPEN
            });

            info(`➕ Trade saved to DB: ${tradeData.symbol} @ $${tradeData.entryPrice}`);
            return trade._id.toString();
        } catch (err) {
            error('Failed to save trade to DB:', err.message);
            throw err;
        }
    }

    /**
     * Get all open trades from MongoDB
     */
    async getOpenTrades() {
        return Trade.find({ status: TRADE_STATUS.OPEN });
    }

    /**
     * Get trade by ID from MongoDB
     */
    async getTrade(tradeId) {
        return Trade.findById(tradeId);
    }

    /**
     * Cancel/remove a trade manually
     */
    async removeTrade(tradeId) {
        await Trade.findByIdAndUpdate(tradeId, {
            status: TRADE_STATUS.CLOSED,
            exitReason: 'MANUAL_CANCEL'
        });
        info(`🗑️ Trade cancelled: ${tradeId}`);
    }

    /**
     * Update market state (for exit calculations)
     */
    updateMarketState(state) {
        this.marketState = { ...this.marketState, ...state };
        this.exitManager.marketState = this.marketState;
    }
}

export default new PositionMonitor();
