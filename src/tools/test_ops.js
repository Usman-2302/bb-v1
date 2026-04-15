
import startScheduler from '../workers/CronScheduler.js';
import startTelegramBot from '../interface/TelegramService.js';

async function testOps() {
    console.log('🧪 Starting Operations Smoke Test...');

    try {
        // 1. Test Scheduler Start
        console.log('\n--- 1. Testing Cron Scheduler ---');
        // We just want to see if it executes the schedule function without crashing
        if (typeof startScheduler === 'function') {
            // We actually execute it. It should log "Initializing..." and return.
            // It won't block the process because cron.schedule is async/event-based.
            startScheduler();
            console.log('✅ Cron Scheduler function executed successfully.');
        } else {
            throw new Error('startScheduler is not a function');
        }

        // 2. Test Telegram Bot Start
        console.log('\n--- 2. Testing Telegram Bot Init ---');
        if (typeof startTelegramBot === 'function') {
            // We pass no token, it should log a warning and return strict check logic
            const result = startTelegramBot(null);
            if (result === undefined) {
                console.log('✅ Telegram Bot handled missing token gracefully (returned undefined).');
            } else {
                console.log('⚠️ Telegram Bot returned unexpected value for missing token.');
            }
        } else {
            throw new Error('startTelegramBot is not a function');
        }

    } catch (err) {
        console.error('❌ Operations Test Failed:', err);
        process.exit(1);
    }

    console.log('\n🎉 Operations Layer Validated.');
    process.exit(0);
}

testOps();
