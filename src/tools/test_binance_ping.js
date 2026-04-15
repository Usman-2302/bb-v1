
import fetch from 'node-fetch';


async function pingBinance() {
    const endpoints = [
        'https://api.binance.com/api/v3/ping',
        'https://api1.binance.com/api/v3/ping',
        'https://api2.binance.com/api/v3/ping',
        'https://api3.binance.com/api/v3/ping'
    ];

    for (const url of endpoints) {
        console.log(`📡 Pinging ${url}...`);
        try {
            const start = Date.now();
            const response = await fetch(url, { timeout: 3000 });
            if (response.ok) {
                const latency = Date.now() - start;
                console.log(`✅ SUCCESS: ${url} (${latency}ms)`);
                return; // Stop on first success
            }
        } catch (err) {
            console.error(`❌ Failed: ${url} - ${err.message}`);
        }
    }
}

pingBinance();
