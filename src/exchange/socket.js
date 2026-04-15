/**
 * @fileoverview Manages real-time data connections via CCXT Pro
 * Handles Price Tickers and User Account Stream
 */

import ccxtPro from 'ccxt';
import EventEmitter from 'events';
import { info, error } from '../services/LoggerService.js';
import { WebSocketError } from '../utils/errors.js';

// Access the Pro features (WebSocket)
const ccxt = ccxtPro.pro;

class WebSocketManager extends EventEmitter {
    constructor() {
        super();
        this.exchange = new ccxt.binance({
            enableRateLimit: true,
            options: { defaultType: 'spot' },
            apiKey: process.env.BINANCE_API_KEY,      // Required for watchBalance
            secret: process.env.BINANCE_API_SECRET
        });
        this.running = false;
    }

    /**
     * Start watching ticker and balance streams
     * @param {string[]} symbols - Array of symbols e.g. ['BTC/USDT', 'ETH/USDT']
     */
    async start(symbols) {
        if (this.running) return;
        this.running = true;

        info(`🔌 Connecting to WebSockets for ${symbols.length} symbols...`);

        // Start independent loops
        this.watchTickerLoop(symbols);

        // Only start user stream if API keys provided
        if (this.exchange.apiKey) {
            this.watchUserLoop();
        } else {
            info('⚠️ No API Keys provided - skipping User Stream (Balance/Orders)');
        }
    }

    async stop() {
        this.running = false;
        await this.exchange.close();
        info('🔌 WebSockets Disconnected');
    }

    async watchTickerLoop(symbols) {
        while (this.running) {
            try {
                // watchTickers automatically handles updates for multiple symbols
                const tickers = await this.exchange.watchTickers(symbols);
                this.emit('tickers', tickers);
            } catch (e) {
                error('WS Ticker Error', { error: e.message });
                await this.sleep(5000); // Backoff
            }
        }
    }

    async watchUserLoop() {
        while (this.running) {
            try {
                const balance = await this.exchange.watchBalance();
                this.emit('balance', balance);
            } catch (e) {
                error('WS Balance Error', { error: e.message });
                await this.sleep(5000); // Backoff
            }
        }
    }

    sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

export default new WebSocketManager();
