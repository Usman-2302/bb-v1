/**
 * @fileoverview Cron Scheduler - The Heartbeat of BulletBrain
 * Schedules recurring tasks: Market Scans, Daily Resets, Health Checks.
 */

import cron from 'node-cron';
import { info, error } from '../services/LoggerService.js';
import { TIME_CONSTANTS } from '../config/constants.js';

// Placeholders for integration - will function as skeletal structure until full integration
import MarketScanner from '../services/MarketScanner.js';

// Placeholders for integration - will function as skeletal structure until full integration
const scannerTask = async () => {
    // MarketScanner runs continuously via WebSocket, no scheduled scan needed
    // The scanner is already processing candles in real-time
    // info('🔍 Scheduled scan skipped (continuous mode active)');
};

const dailyResetTask = async () => {
    info('📅 Performing Daily Reset...');
    // TODO: Reset daily loss, calculate regime
};

const healthCheckTask = () => {
    // Lightweight heartbeat
    // info('💓 System Heartbeat: CPU/Mem OK');
};

/**
 * Initialize and start all cron jobs
 */
export function startScheduler() {
    info('⏰ Initializing Cron Scheduler...');

    // 1. Market Scanner (Every 15 min: 00, 15, 30, 45)
    cron.schedule('*/15 * * * *', async () => {
        try {
            await scannerTask();
        } catch (err) {
            error('Rate Limit or Scan Error', err);
        }
    });

    // 2. Daily Reset (00:00 UTC)
    cron.schedule('0 0 * * *', async () => {
        try {
            await dailyResetTask();
        } catch (err) {
            error('Daily Reset Failed', err);
        }
    }, {
        timezone: "UTC"
    });

    // 3. Health Check (Every 1 minute)
    cron.schedule('* * * * *', () => {
        healthCheckTask();
    });

    info('✅ Scheduler Active: Scanner(15m), DailyReset(00:00 UTC)');
}

export default startScheduler;
