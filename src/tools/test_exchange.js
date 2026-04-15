
import 'dotenv/config';
import ExchangeService from '../exchange/ExchangeService.js';
import { info } from '../services/LoggerService.js';

async function runTest() {
    console.log('🧪 Testing Exchange API Credentials...');

    // 1. Verify Connection
    const isConnected = await ExchangeService.checkConnection();

    if (isConnected) {
        // 2. Check Balance
        const balance = await ExchangeService.getFreeBalance();
        console.log(`💰 Available USDT Balance: $${balance.toFixed(2)}`);
    } else {
        console.log('❌ Connection Check Failed. Please verify API Keys and IP Permissions.');
    }

    process.exit(0);
}

runTest();
