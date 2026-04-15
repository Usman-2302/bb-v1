
import WebSocket from 'ws';

const ws = new WebSocket('wss://stream.binance.com:9443/ws/btcusdt@ticker');

console.log('📡 Testing WebSocket (Port 9443)...');

const timeout = setTimeout(() => {
    console.error('❌ WebSocket Timeout (10s)');
    process.exit(1);
}, 10000);

ws.on('open', () => {
    console.log('✅ WebSocket Connected!');
});

ws.on('message', (data) => {
    console.log('✅ Received Message (Data Flowing)');
    clearTimeout(timeout);
    ws.close();
    process.exit(0);
});

ws.on('error', (err) => {
    console.error(`❌ WebSocket Error: ${err.message}`);
    process.exit(1);
});
