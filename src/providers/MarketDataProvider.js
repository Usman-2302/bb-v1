
import ccxt from 'ccxt';
import WebSocket from 'ws';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';
import { info, error, warn } from '../services/LoggerService.js';

class MarketDataProvider {
    constructor() {
        this.wsClients = new Map(); // Store sockets by type/symbol
        this.priceCache = new Map();
        this.wsHealthy = false;
        this.lastWSUpdate = Date.now();
        this.reconnectTimer = null;

        // Initialize REST client immediately
        this.setupRESTClient();
    }

    /**
     * Setup CCXT with explicit Proxy Agent if needed
     */
    setupRESTClient() {
        const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
        let agent = undefined;

        if (proxy) {
            if (proxy.startsWith('socks')) {
                agent = new SocksProxyAgent(proxy);
            } else {
                agent = new HttpsProxyAgent(proxy);
            }
            info(`🌐 MarketDataProvider: Using Proxy for REST: ${proxy}`);
        }

        this.exchange = new ccxt.binance({
            apiKey: process.env.EXCHANGE_API_KEY,
            secret: process.env.EXCHANGE_SECRET,
            enableRateLimit: true,
            agent: agent, // Explicit agent for CCXT
            options: {
                defaultType: 'spot'
            }
        });
    }

    /**
     * Start Real-time Price Stream via WebSocket
     * Port 9443 is used to bypass common blocks.
     * @param {string[]} symbols - e.g. ['BTC/USDT', 'ETH/USDT']
     */
    async startPriceStream(symbols) {
        // Construct stream URL
        // format: stream.binance.com:9443/ws/btcusdt@ticker/ethusdt@ticker
        // or /stream?streams=...

        // Let's use !ticker@arr for all symbols if we want broad market, 
        // OR specific streams for the requested list.
        // The analysis suggested: wss://stream.binance.com:9443/ws/!ticker@arr
        // But that gives ALL symbols (heavy). Let's stick to requested symbols for efficiency 
        // unless we want a full market view.
        // Let's use the specific candle streams as before, they were useful, OR ticker for price.
        // User's Tickerlist2 used @trade.
        // Analysis suggested !ticker@arr. 
        // Let's implement specific kline streams to keep compatibility with MarketScanner logic (waiting for candle close).

        const streams = symbols.map(s => `${s.replace('/', '').toLowerCase()}@kline_1m`).join('/');
        const wsUrl = `wss://stream.binance.com:9443/stream?streams=${streams}`;

        info(`🔌 Connecting to Hybrid Stream: ${wsUrl}`);

        this.ws = new WebSocket(wsUrl);

        this.ws.on('open', () => {
            info('✅ HybridProvider: WebSocket Connected');
            this.wsHealthy = true;
            this.startHeartbeat();
        });

        this.ws.on('message', (data) => {
            this.lastWSUpdate = Date.now();
            this.wsHealthy = true;

            try {
                const parsed = JSON.parse(data);
                // Handle Combined Stream Format: { stream: '...', data: { ... } }
                if (parsed.data && parsed.data.e === 'kline') {
                    this.handleKlineMessage(parsed.data);
                }
            } catch (err) {
                error('WS Parse Error', err.message);
            }
        });

        this.ws.on('error', (err) => {
            error('HybridProvider WS Error', err.message);
            this.wsHealthy = false;
        });

        this.ws.on('close', () => {
            warn('⚠️ HybridProvider WS Closed');
            this.wsHealthy = false;
            this.scheduleReconnect(symbols);
        });
    }

    handleKlineMessage(klineData) {
        // Update Price Cache
        const symbol = klineData.s; // e.g. BTCUSDT
        const closePrice = parseFloat(klineData.k.c);
        this.priceCache.set(symbol, closePrice);

        // If candle is closed, emit event or notify listeners
        // For this hybrid provider, we can emit events. 
        // Since we didn't extend EventEmitter, let's add a callback mechanism or simple EventEmitting
        if (this.onCandleClose && klineData.k.x) {
            const candle = {
                symbol: klineData.s,
                startTime: klineData.k.t,
                close: closePrice,
                closeTime: klineData.k.T,
                isFinal: true
            };
            this.onCandleClose(candle);
        }
    }

    /**
     * Register callback for closed candles
     */
    onCandle(callback) {
        this.onCandleClose = callback;
    }

    scheduleReconnect(symbols) {
        if (this.reconnectTimer) return;
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            info('🔄 Reconnecting Price Stream...');
            this.startPriceStream(symbols);
        }, 5000);
    }

    startHeartbeat() {
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
        this.heartbeatInterval = setInterval(() => {
            if (Date.now() - this.lastWSUpdate > 60000) {
                warn('⚠️ WS Stale - Heartbeat failed');
                this.wsHealthy = false;
                // Optional: Force reconnect
                if (this.ws) this.ws.terminate();
            }
        }, 30000);
    }

    /**
     * Get Current Price (Hybrid: Cache -> REST Fallback)
     */
    async getCurrentPrice(symbol) {
        const cleanSymbol = symbol.replace('/', '').toUpperCase(); // BTC/USDT -> BTCUSDT mainly if we keyed by simple
        // Note: Binance stream returns BTCUSDT. cache key is BTCUSDT.
        // User inputs BTC/USDT.
        const cacheKey = SymbolMap[symbol] || symbol.replace('/', '');

        if (this.wsHealthy && this.priceCache.has(cacheKey)) {
            return this.priceCache.get(cacheKey);
        }

        warn(`⚠️ Fetching price via REST fallback for ${symbol}`);
        try {
            const ticker = await this.exchange.fetchTicker(symbol);
            this.priceCache.set(cacheKey, ticker.last);
            return ticker.last;
        } catch (err) {
            error(`REST Price Fetch Failed for ${symbol}`, err.message);
            return null;
        }
    }

    /**
     * Fetch Historical Candles (REST)
     */
    async getHistory(symbol, timeframe, limit = 50) {
        try {
            return await this.exchange.fetchOHLCV(symbol, timeframe, undefined, limit);
        } catch (err) {
            error(`REST History Fetch Failed for ${symbol}`, err.message);
            throw err;
        }
    }
}

// Simple Helper for Symbol Mapping if needed
const SymbolMap = {};

export default new MarketDataProvider();
