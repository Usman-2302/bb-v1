
import ccxt from 'ccxt';
import 'dotenv/config'; // Load env to check for proxy
import { HttpsProxyAgent } from 'https-proxy-agent';

async function testLiveConnection() {
    console.log('🌍 LIVE MARKET DATA TEST');
    console.log('---------------------------');
    console.log('Connecting to Binance Public API...');

    const config = { enableRateLimit: true };

    // Attempt to use Proxy if defined (User mentioned Proxy issues)
    // Proxy removed as per user request for direct connection verification
    // if (process.env.TELEGRAM_PROXY) { ... }

    const exchange = new ccxt.binance(config);

    try {
        // 1. Fetch Ticker (Fastest check)
        const symbol = 'BTC/USDT';
        console.log(`\n🔍 Fetching Live Price for ${symbol}...`);

        const ticker = await exchange.fetchTicker(symbol);

        console.log(`\n✅ PUBLIC API SUCCESS!`);
        console.log(`💰 Current BTC Price: $${ticker.last}`);

        // 2. Private API Check
        console.log('\n🔐 Testing Private API (Account Balance)...');

        // Reload exchange with keys for private access
        const privateExchange = new ccxt.binance({
            apiKey: process.env.EXCHANGE_API_KEY,
            secret: process.env.EXCHANGE_SECRET,
            enableRateLimit: true
        });

        const balance = await privateExchange.fetchBalance();
        console.log(`\n✅ PRIVATE API SUCCESS!`);
        console.log(`Checking USDT Balance: ${balance['USDT'] ? balance['USDT'].free : '0'}`);

        console.log('\n--- Conclusion ---');
        console.log('YES, we are scanning the REAL market.');
        console.log('YES, API Keys & IP Whitelist are working.');

    } catch (err) {
        console.error('\n❌ Connection Failed:', err.message);
        if (err.message.includes('ETIMEDOUT') || err.message.includes('ECONNREFUSED')) {
            console.log('\n💡 TIP: It looks like Binance might be blocked or unreachable.');
            console.log('If you are using a proxy for Telegram, checking if we need to apply it here helps.');
        } else if (err.message.includes('API key')) {
            console.log('\n💡 TIP: Issue with API Keys or IP Whitelist.');
        }
    }
}

testLiveConnection();
