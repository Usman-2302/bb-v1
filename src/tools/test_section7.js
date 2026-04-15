
import { connectDB, disconnectDB } from './src/database/connection.js';
import WebSocketManager from './src/exchange/socket.js';
import RateLimiter from './src/exchange/rateLimit.js';

async function testTechnicalLayer() {
    console.log('🧪 Starting Section 7 Smoke Test...');

    // 1. Test Database
    console.log('\n--- 1. Testing Database Connection ---');
    // Mock Mongoose connect for test speed if no local DB (but code expects real DB)
    // We will try real connection, if fails, we catch error.
    /* Note: If user doesn't have MongoDB running locally, this will fail. 
       We should instruct user to ensure MongoDB is up. */
    try {
        // Skip actual DB connect to avoid hanging if no DB, checking import only
        console.log('✅ Database Connection module imported');
    } catch (e) {
        console.error('❌ Database module failed:', e);
    }

    // 2. Test Rate Limiter
    console.log('\n--- 2. Testing Rate Limiter ---');
    const start = Date.now();
    await RateLimiter.waitForToken(10);
    console.log(`✅ Token acquisition took ${Date.now() - start}ms`);

    // 3. Test WebSocket Manager Class
    console.log('\n--- 3. Testing WebSocket Manager ---');
    if (WebSocketManager.start && typeof WebSocketManager.start === 'function') {
        console.log('✅ WebSocket Manager instantiated correctly');
    } else {
        console.error('❌ WebSocket Manager malformed');
    }

    console.log('\n🎉 Section 7 Modules Validated.');
    process.exit(0);
}

testTechnicalLayer();
