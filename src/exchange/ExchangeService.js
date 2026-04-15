
import ccxt from 'ccxt';
import { info, error, warn } from '../services/LoggerService.js';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';

class ExchangeService {
    constructor() {
        this.exchange = null;
        this.isReady = false;
        this._initialize();
    }

    _initialize() {
        try {
            const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
            let agent = undefined;

            if (proxy) {
                if (proxy.startsWith('socks')) {
                    agent = new SocksProxyAgent(proxy);
                } else {
                    agent = new HttpsProxyAgent(proxy);
                }
                info(`🌐 ExchangeService: Using Proxy: ${proxy}`);
            }

            this.exchange = new ccxt.binance({
                apiKey: process.env.EXCHANGE_API_KEY,
                secret: process.env.EXCHANGE_SECRET,
                enableRateLimit: true,
                agent: agent,
                options: {
                    defaultType: 'spot',
                    adjustForTimeDifference: true // Important for timestamp errors
                }
            });

            // Basic check (no request yet)
            if (process.env.EXCHANGE_API_KEY && process.env.EXCHANGE_SECRET) {
                const key = process.env.EXCHANGE_API_KEY;
                info(`🔑 ExchangeService: Key Loaded (${key.substring(0, 4)}...)`);
                this.isReady = true;
            } else {
                warn('⚠️ ExchangeService initialized without API Keys (Read-Only Mode)');
            }

        } catch (err) {
            error('ExchangeService Initialization Error', err);
        }
    }

    /**
     * Get USDT Balance
     * @returns {Promise<number>} Free USDT balance
     */
    async getFreeBalance() {
        if (!this.isReady) return 0;
        try {
            const balance = await this.exchange.fetchBalance();
            return balance['USDT'] ? balance['USDT'].free : 0;
        } catch (err) {
            error('Failed to fetch balance', err.message);
            return 0;
        }
    }

    /**
     * Place a Market Buy Order
     * @param {string} symbol - e.g. 'BTC/USDT'
     * @param {number} amount - Amount in base currency (e.g. 0.001 BTC) OR quote currency if handled
     * NOTE: CCXT typically takes amount in BASE currency.
     * To buy $100 worth of BTC, we need to calculate: 100 / price.
     * 
     * @param {Object} params - extra params
     */
    async placeMarketBuy(symbol, amountInBase, params = {}) {
        if (!this.isReady) throw new Error('Exchange Not Ready');

        info(`🛒 Placing MARKET BUY: ${amountInBase} ${symbol}`);
        try {
            const order = await this.exchange.createOrder(symbol, 'market', 'buy', amountInBase, undefined, params);
            info(`✅ Buy Order Executed: ID ${order.id}`);
            return order;
        } catch (err) {
            error(`Buy Order Failed for ${symbol}`, err.message);
            throw err;
        }
    }

    /**
     * Place a Market Sell Order
     * @param {string} symbol 
     * @param {number} amountInBase 
     */
    async placeMarketSell(symbol, amountInBase, params = {}) {
        if (!this.isReady) throw new Error('Exchange Not Ready');

        info(`📉 Placing MARKET SELL: ${amountInBase} ${symbol}`);
        try {
            const order = await this.exchange.createOrder(symbol, 'market', 'sell', amountInBase, undefined, params);
            info(`✅ Sell Order Executed: ID ${order.id}`);
            return order;
        } catch (err) {
            error(`Sell Order Failed for ${symbol}`, err.message);
            throw err;
        }
    }

    /**
     * Verify credentials and connection
     */
    async checkConnection() {
        try {
            await this.exchange.fetchBalance(); // Requires keys
            info('✅ Exchange Connection Verified (Authenticated)');
            return true;
        } catch (err) {
            console.error('FULL EXCHANGE ERROR MSG:', err.message); // Specific message
            error('❌ Exchange Connection Failed', err.message);
            return false;
        }
    }

    // ============================================
    // NEW METHODS - Task 1: Order Execution
    // ============================================

    /**
     * Buy using USDT amount (e.g., "buy $50 of SOL")
     * Uses Binance's quoteOrderQty parameter for exact USDT spending
     * @param {string} symbol - e.g. 'SOL/USDT'
     * @param {number} usdtAmount - Amount in USDT to spend
     * @returns {Promise<Object>} Order result
     */
    async buyWithUSDT(symbol, usdtAmount) {
        if (!this.isReady) throw new Error('Exchange Not Ready');

        // Binance minimum is $10, add safety buffer
        if (usdtAmount < 10) {
            throw new Error(`Order too small: $${usdtAmount}. Minimum is $10.`);
        }

        info(`🛒 Placing MARKET BUY: $${usdtAmount} worth of ${symbol}`);
        try {
            // Use quoteOrderQty to specify USDT amount instead of base amount
            const order = await this.exchange.createOrder(
                symbol,
                'market',
                'buy',
                undefined, // amount is undefined when using quoteOrderQty
                undefined, // price is undefined for market orders
                { quoteOrderQty: usdtAmount }
            );

            info(`✅ Buy Order Executed: ID ${order.id}, Filled: ${order.filled} ${symbol.split('/')[0]}`);
            return order;
        } catch (err) {
            error(`Buy (USDT) Order Failed for ${symbol}`, err.message);
            throw err;
        }
    }

    /**
     * Get current holdings of a specific coin
     * @param {string} symbol - e.g. 'SOL/USDT' or 'SOL'
     * @returns {Promise<number>} Free balance of the base asset
     */
    async getPositionSize(symbol) {
        if (!this.isReady) return 0;

        // Extract base currency: 'SOL/USDT' -> 'SOL', or just 'SOL' -> 'SOL'
        const base = symbol.includes('/') ? symbol.split('/')[0] : symbol;

        try {
            const balance = await this.exchange.fetchBalance();
            const free = balance[base]?.free || 0;
            const total = balance[base]?.total || 0;

            info(`📊 ${base} Position: Free=${free}, Total=${total}`);
            return free;
        } catch (err) {
            error(`Failed to fetch position for ${symbol}`, err.message);
            return 0;
        }
    }

    /**
     * Sell entire position of a coin
     * @param {string} symbol - e.g. 'SOL/USDT'
     * @returns {Promise<Object>} Order result or null if no position
     */
    async sellAll(symbol) {
        if (!this.isReady) throw new Error('Exchange Not Ready');

        const positionSize = await this.getPositionSize(symbol);

        if (positionSize <= 0) {
            warn(`⚠️ No ${symbol} position to sell`);
            return null;
        }

        info(`📉 Selling ALL ${symbol}: ${positionSize} units`);
        return this.placeMarketSell(symbol, positionSize);
    }

    /**
     * Get full balance snapshot for all assets
     * @returns {Promise<Object>} Balance object with all currencies
     */
    async getFullBalance() {
        if (!this.isReady) return {};

        try {
            const balance = await this.exchange.fetchBalance();
            // Filter to only show non-zero balances
            const nonZero = {};
            for (const [currency, data] of Object.entries(balance)) {
                if (data && typeof data === 'object' && (data.free > 0 || data.total > 0)) {
                    nonZero[currency] = { free: data.free, total: data.total };
                }
            }
            return nonZero;
        } catch (err) {
            error('Failed to fetch full balance', err.message);
            return {};
        }
    }
}

export default new ExchangeService();
