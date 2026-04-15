
import BinanceStream from '../services/BinanceStream.js';

console.log('🧪 Testing Binance WebSocket Stream...');

// Subscribe to a few symbols
const symbols = ['BTC/USDT', 'ETH/USDT'];
console.log(`📡 Subscribing to: ${symbols.join(', ')}`);

BinanceStream.subscribe(symbols, '1m'); // 1m for faster updates

BinanceStream.on('candle', (candle) => {
    // console.log('Raw Candle:', candle);
    const status = candle.isFinal ? '✅ CLOSED' : '⏳ OPEN';
    console.log(`[${new Date().toLocaleTimeString()}] ${candle.symbol} | $${candle.close} | ${status}`);

    if (candle.isFinal) {
        console.log('🎉 Received a FINAL candle. Connectivity verified!');
        process.exit(0);
    }
});

// Timeout after 60 seconds if no final candle (might take a minute)
setTimeout(() => {
    console.log('⚠️ Timeout reached. Closing connection.');
    BinanceStream.close();
    process.exit(0);
}, 60000);
