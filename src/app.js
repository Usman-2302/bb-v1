/**
 * @fileoverview Application Entry Point
 * Wires up all system components and starts the bot.
 */

import 'dotenv/config'; // Load .env file
import { connectDB } from './database/connection.js'; // Assumed existing or to be created
import startScheduler from './workers/CronScheduler.js';
import startTelegramBot from './interface/TelegramService.js';
import MarketScanner from './services/MarketScanner.js'; // Import Scanner
import PositionMonitor from './workers/PositionMonitor.js'; // Import Position Monitor
import { info, error, warn } from './services/LoggerService.js';
import process from 'process';

// Load ENV (if using dotenv, typically done via command line or separate config)
// ensuring we have basic config loaded

async function startApp() {
    try {
        console.clear();
        info('🚀 BULLETBRAIN System Starting...');

        // 1. Database Connection
        info('🔌 Connecting to Database...');
        await connectDB();
        info('✅ Database Connected (MongoDB Atlas)');

        // 2. Initialize Telegram Bot
        const token = process.env.TELEGRAM_TOKEN;
        if (token) {
            info('🤖 Initializing Telegram Bot...');
            await startTelegramBot(token);
        } else {
            warn('⚠️ TELEGRAM_TOKEN missing. Bot running in Headless Mode.');
        }

        // 3a. Start Market Stream (Entry Detection)
        info('📡 Initializing Market Stream...');
        MarketScanner.start();

        // 3b. Start Position Monitor (Exit Detection)
        info('👁️ Initializing Position Monitor...');
        PositionMonitor.start();

        // 3c. Start Scheduler (Heartbeat)
        info('⏰ Starting Job Scheduler...');
        startScheduler();

        // 4. Paper Trading Mode Check
        const mode = process.env.NODE_ENV || 'development';
        info(`🎯 System Active in [${mode.toUpperCase()}] mode`);

        if (mode === 'paper') {
            info('📝 PAPER TRADING ENABLED - No real funds will be used.');
        }

    } catch (err) {
        error('💥 Critical Startup Error', err);
        process.exit(1);
    }
}

// Graceful Shutdown
process.on('SIGINT', () => {
    info('🛑 System Shutting Down (SIGINT)...');
    process.exit(0);
});

process.on('unhandledRejection', (reason, promise) => {
    error('Unhandled Rejection at:', promise, 'reason:', reason);
});

startApp();
