# Component: WebSocket Manager
**Path:** `src/exchange/socket.js`

## Purpose
Manages real-time data connections. REST APIs are too slow for an active bot; WebSockets are mandatory.

## Logic

```javascript
// src/exchange/socket.js

const ccxt = require('ccxt').pro; // Pro version supports WS
const EventEmitter = require('events');

class WebSocketManager extends EventEmitter {
  constructor() {
    super();
    this.exchange = new ccxt.binance({
      enableRateLimit: true,
      options: { defaultType: 'spot' }
    });
    this.running = false;
  }

  async start(symbols) {
    this.running = true;
    console.log(`🔌 Connecting to WebSockets for ${symbols.length} symbols...`);
    
    // 1. Loop per symbol (or batch if supported)
    // CCXT handles the multiplexing internally usually
    this.watchTickerLoop(symbols);
    this.watchUserLoop(); // Account balance/orders
  }

  async watchTickerLoop(symbols) {
    while (this.running) {
      try {
        // Watch multiple tickers (Efficient)
        const tickers = await this.exchange.watchTickers(symbols);
        this.emit('tickers', tickers);
      } catch (e) {
        console.error('WS Ticker Error:', e);
        await this.sleep(5000);
      }
    }
  }

  async watchUserLoop() {
    // Authenticated data
    while (this.running) {
      try {
        const balance = await this.exchange.watchBalance();
        this.emit('balance', balance);
      } catch (e) {
        console.error('WS Balance Error:', e);
        await this.sleep(5000);
      }
    }
  }

  sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = WebSocketManager;
```
