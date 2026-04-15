
import WebSocket from 'ws';
import EventEmitter from 'events';
import { info, error, warn } from './LoggerService.js';

class BinanceStream extends EventEmitter {
    constructor() {
        super();
        this.sockets = [];
        this.baseEndpoint = 'wss://stream.binance.com:9443';
        this.reconnectAttempts = 0;
        this.isReconnecting = false;
        this.activeSymbols = [];
    }

    /**
     * Subscribe to live candle data for symbols
     * @param {string[]} symbols - Array of symbols e.g. ['BTC/USDT', 'ETH/USDT']
     * @param {string} timeframe - Candle timeframe e.g. '1m', '1h'
     */
    subscribe(symbols, timeframe = '1h') {
        this.activeSymbols = symbols;
        this.timeframe = timeframe;
        this.connect();
    }

    connect() {
        if (this.sockets.length > 0) {
            this.close();
        }

        info(`🔌 Connecting to Binance Stream for ${this.activeSymbols.length} symbols...`);

        // Binance allows multiple streams in one connection URL:
        // stream.binance.com:9443/stream?streams=<streamName1>/<streamName2>/...
        // Format: <symbol>@kline_<interval>

        const streams = this.activeSymbols.map(s => {
            const cleanSymbol = s.replace('/', '').toLowerCase();
            return `${cleanSymbol}@kline_${this.timeframe}`;
        }).join('/');

        const url = `${this.baseEndpoint}/stream?streams=${streams}`; // Combined stream endpoint

        try {
            const ws = new WebSocket(url);

            ws.on('open', () => {
                info('✅ Binance WebSocket Connected');
                this.reconnectAttempts = 0;
                this.isReconnecting = false;
            });

            ws.on('message', (data) => {
                try {
                    const message = JSON.parse(data);
                    // message format: { stream: 'btcusdt@kline_1h', data: { e: 'kline', ... } }

                    if (message.data && message.data.e === 'kline') {
                        const kline = message.data.k;

                        // Emit 'candle' event
                        // mapped to our internal format
                        const candleUpdate = {
                            symbol: message.data.s, // Symbol (e.g., BTCUSDT)
                            startTime: kline.t,
                            closeTime: kline.T,
                            open: parseFloat(kline.o),
                            high: parseFloat(kline.h),
                            low: parseFloat(kline.l),
                            close: parseFloat(kline.c),
                            volume: parseFloat(kline.v),
                            isFinal: kline.x // True if candle is closed
                        };

                        this.emit('candle', candleUpdate);
                    }
                } catch (err) {
                    error('Stream Message Parse Error', err.message);
                }
            });

            ws.on('error', (err) => {
                error('WebSocket Error', err.message);
            });

            ws.on('close', () => {
                warn('⚠️ WebSocket Connection Closed');
                this.attemptReconnect();
            });

            this.sockets.push(ws);

        } catch (err) {
            error('WebSocket Connection Fatal Error', err.message);
            this.attemptReconnect();
        }
    }

    attemptReconnect() {
        if (this.isReconnecting) return;
        this.isReconnecting = true;

        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000); // Exponential backoff max 30s
        warn(`🔄 Reconnecting in ${delay / 1000}s... (Attempt ${this.reconnectAttempts + 1})`);

        this.reconnectAttempts++;
        setTimeout(() => {
            this.connect();
        }, delay);
    }

    close() {
        this.sockets.forEach(ws => ws.terminate());
        this.sockets = [];
    }
}

export default new BinanceStream();
