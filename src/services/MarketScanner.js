/**
 * @fileoverview Market Scanner Service
 * Fetches data, runs analysis, and EXECUTES TRADES.
 * 
 * Flow: Candle Update → Score → Risk Check → Execute Buy → Save to DB
 */

import MarketDataProvider from '../providers/MarketDataProvider.js';
import ScoringEngine from '../engine/ScoringEngine.js';
import RiskManager from '../risk/RiskManager.js';
import ExchangeService from '../exchange/ExchangeService.js';
import PositionMonitor from '../workers/PositionMonitor.js';
import IndicatorService from './IndicatorService.js';
import { sendAlert } from '../interface/TelegramService.js';
import { info, error, warn } from './LoggerService.js';
import { EXCHANGE_LIMITS, POSITION_SIZING } from '../config/bulletConfig.js';

// Configuration
const SYMBOLS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT'];
const TIMEFRAME = '1m';

// Trading mode check
const IS_PAPER_MODE = process.env.NODE_ENV === 'paper';

export class MarketScanner {
    constructor() {
        this.isRunning = false;

        // Cooldown tracking (prevent duplicate buys)
        this.recentBuys = new Map(); // symbol -> timestamp
        this.COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes between buys of same symbol

        // Mock State for Engine (to be replaced with DB/MarketState)
        this.mockMarketState = {
            regime: 'bull',
            fearGreedIndex: 50
        };
        this.scoringEngine = new ScoringEngine(this.mockMarketState);

        // Portfolio State
        this.portfolio = {
            totalCapital: 1000, // Will be loaded from DB/Exchange
            totalRiskExposure: 0,
            bulletSize: 100,
            positions: []
        };
        this.riskManager = new RiskManager(this.portfolio, this.mockMarketState);
    }

    async start() {
        if (this.isRunning) return;
        this.isRunning = true;
        info('🚀 Market Scanner Starting (Live Execution Mode)...');

        if (IS_PAPER_MODE) {
            warn('📝 PAPER MODE: Trades will be logged but NOT executed.');
        }

        // 1. Load initial capital from exchange
        await this.loadPortfolioFromExchange();

        // 2. Initialize Stream
        MarketDataProvider.startPriceStream(SYMBOLS);

        // 3. Listen for Candle Updates
        MarketDataProvider.onCandle(async (candle) => {
            await this.processCandle(candle);
        });
    }

    /**
     * Load real portfolio data from exchange
     */
    async loadPortfolioFromExchange() {
        try {
            const balance = await ExchangeService.getFreeBalance();
            this.portfolio.totalCapital = balance;
            this.portfolio.bulletSize = this.calculateBulletSize(balance);
            info(`💰 Portfolio loaded: $${balance.toFixed(2)} USDT, Bullet: $${this.portfolio.bulletSize.toFixed(2)}`);
        } catch (err) {
            warn(`Could not load portfolio from exchange: ${err.message}`);
            info(`Using default portfolio: $${this.portfolio.totalCapital}`);
        }
    }

    /**
     * Calculate bullet size based on capital
     */
    calculateBulletSize(capital) {
        const rawSize = capital * POSITION_SIZING.TARGET_PERCENT;
        // Ensure meets minimum order size
        return Math.max(rawSize, EXCHANGE_LIMITS.SAFE_MINIMUM);
    }

    async processCandle(candle) {
        const symbol = this.formatSymbol(candle.symbol);

        try {
            // Check cooldown
            if (this.isOnCooldown(symbol)) {
                return; // Skip - recently bought
            }

            // 1. Build Coin Candidate
            const coinCandidate = {
                symbol,
                price: candle.close,
                currentPrice: candle.close,
                candlesDaily: [],
                volumeAvg30d: 1000000,
                volumeAvg7d: 1200000,

                // Calculate REAL indicators (async)
                indicators: await IndicatorService.calculateRealIndicators(symbol)
            };

            // 2. Score
            const scoreResult = await this.scoringEngine.calculateScore(coinCandidate);

            if (scoreResult.totalScore >= 60) {
                info(`  ${symbol} Score: ${scoreResult.totalScore} (Action: ${scoreResult.action})`);
            }

            // 3. Check for BUY signal
            if (scoreResult.action === 'BUY') {
                await this.handleBuySignal(symbol, candle, scoreResult, coinCandidate);
            }
        } catch (err) {
            error(`Processing error for ${symbol}`, err.message);
        }
    }

    /**
     * Handle approved BUY signal - execute trade
     */
    async handleBuySignal(symbol, candle, scoreResult, coinCandidate) {
        // 1. Risk evaluation
        const riskResult = await this.riskManager.evaluateEntryRisk(coinCandidate);

        if (!riskResult.approved) {
            info(`⚠️ ${symbol} BUY rejected by Risk: ${riskResult.reason}`);
            return;
        }

        // 2. Calculate position size
        const bulletSize = this.portfolio.bulletSize;

        if (bulletSize < EXCHANGE_LIMITS.SAFE_MINIMUM) {
            warn(`⚠️ Insufficient capital: $${bulletSize} < $${EXCHANGE_LIMITS.SAFE_MINIMUM}`);
            return;
        }

        info(`✅ BUY APPROVED: ${symbol} @ $${candle.close} | Bullet: $${bulletSize}`);

        // 3. Execute or Paper Trade
        if (IS_PAPER_MODE) {
            await this.executePaperTrade(symbol, candle, scoreResult, bulletSize);
        } else {
            await this.executeRealTrade(symbol, candle, scoreResult, bulletSize);
        }

        // 4. Set cooldown
        this.setCooldown(symbol);
    }

    /**
     * Execute REAL trade on exchange
     */
    async executeRealTrade(symbol, candle, scoreResult, bulletSize) {
        try {
            info(`🛒 EXECUTING REAL BUY: $${bulletSize} of ${symbol}`);

            // 1. Place market buy order
            const order = await ExchangeService.buyWithUSDT(symbol, bulletSize);

            const entryPrice = order.average || order.price || candle.close;
            const quantity = order.filled || (bulletSize / entryPrice);

            // 2. Save trade to MongoDB
            const tradeId = await PositionMonitor.addTrade({
                symbol: symbol,
                entryPrice: entryPrice,
                quantity: quantity,
                stopLoss: entryPrice * 0.94, // 6% stop
                entryScore: scoreResult.totalScore,
                entrySignals: scoreResult.signals || [],
                partialsAllowed: bulletSize >= 50 // Allow partials if position is large enough
            });

            // 3. Send Telegram alert
            const message = `🚀 *TRADE EXECUTED*\n\n` +
                `Symbol: *${symbol}*\n` +
                `Entry: $${entryPrice.toFixed(4)}\n` +
                `Quantity: ${quantity.toFixed(6)}\n` +
                `Score: ${scoreResult.totalScore}/100\n` +
                `Stop Loss: $${(entryPrice * 0.94).toFixed(4)}\n` +
                `Order ID: ${order.id}\n` +
                `Trade ID: ${tradeId}`;

            await sendAlert(message);
            info(`✅ Trade saved: ${tradeId}`);

        } catch (err) {
            error(`❌ TRADE EXECUTION FAILED: ${symbol}`, err.message);
            await sendAlert(`❌ *TRADE FAILED*\n${symbol}\nError: ${err.message}`);
        }
    }

    /**
     * Paper trade - log only, no real execution
     */
    async executePaperTrade(symbol, candle, scoreResult, bulletSize) {
        const entryPrice = candle.close;
        const quantity = bulletSize / entryPrice;

        info(`📝 PAPER TRADE: ${symbol} @ $${entryPrice} | Qty: ${quantity.toFixed(6)}`);

        // Still save to DB for tracking (optional)
        try {
            const tradeId = await PositionMonitor.addTrade({
                symbol: symbol,
                entryPrice: entryPrice,
                quantity: quantity,
                stopLoss: entryPrice * 0.94,
                entryScore: scoreResult.totalScore,
                entrySignals: ['PAPER_TRADE'],
                partialsAllowed: true
            });

            const message = `📝 *PAPER TRADE*\n\n` +
                `Symbol: *${symbol}*\n` +
                `Entry: $${entryPrice.toFixed(4)}\n` +
                `Quantity: ${quantity.toFixed(6)}\n` +
                `Score: ${scoreResult.totalScore}/100\n` +
                `Trade ID: ${tradeId}`;

            await sendAlert(message);
        } catch (err) {
            // Paper trade DB save failed - not critical
            warn(`Paper trade DB save failed: ${err.message}`);
        }
    }

    // ============================================
    // COOLDOWN MANAGEMENT
    // ============================================

    isOnCooldown(symbol) {
        const lastBuy = this.recentBuys.get(symbol);
        if (!lastBuy) return false;
        return Date.now() - lastBuy < this.COOLDOWN_MS;
    }

    setCooldown(symbol) {
        this.recentBuys.set(symbol, Date.now());
    }

    // ============================================
    // UTILITIES
    // ============================================

    formatSymbol(raw) {
        if (raw.endsWith('USDT') && !raw.includes('/')) {
            return raw.replace('USDT', '/USDT');
        }
        return raw;
    }
}

export default new MarketScanner();
