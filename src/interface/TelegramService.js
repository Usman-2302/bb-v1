/**
 * @fileoverview Telegram Bot Interface
 * The "Voice" of BulletBrain. Provides status updates and emergency controls.
 */

import { Telegraf } from 'telegraf';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { info, warn, error } from '../services/LoggerService.js';

// Mock DB interactions for now
const MarketState = {
    findOne: async () => ({
        regime: 'bull',
        activeBullets: 3,
        dailyLoss: 0.005,
        btcTrend: 'UP',
        isTradingPaused: false
    }),
    updateOne: async () => { }
};

let activeBot = null;

/**
 * Initialize Telegram Bot
 * @param {string} token 
 */
export async function startTelegramBot(token) {
    if (!token) {
        warn('⚠️ No TELEGRAM_TOKEN provided. Bot interface disabled.');
        return;
    }

    const proxy = process.env.TELEGRAM_PROXY;
    const options = {};

    if (proxy) {
        info(`🌐 Using Telegram Proxy: ${proxy}`);
        if (proxy.startsWith('socks')) {
            const { SocksProxyAgent } = await import('socks-proxy-agent');
            options.agent = new SocksProxyAgent(proxy);
        } else {
            options.agent = new HttpsProxyAgent(proxy);
        }
    }

    const bot = new Telegraf(token, {
        telegram: { agent: options.agent }
    });
    activeBot = bot;

    // ... (rest of the commands) ...


    // 1. /status logic
    bot.command('status', async (ctx) => {
        try {
            // In real app, fetch from DB
            const state = await MarketState.findOne({ _id: 'GLOBAL' });

            const profitEmoji = state.dailyLoss >= 0 ? '🟢' : '🔴';
            const pausedStatus = state.isTradingPaused ? '🛑 PAUSED' : '✅ ACTIVE';

            const message =
                `📊 *SYSTEM STATUS*\n\n` +
                `Mode: ${pausedStatus}\n` +
                `Regime: ${state.regime ? state.regime.toUpperCase() : 'UNKNOWN'}\n` +
                `Bullets: ${state.activeBullets || 0}/7 Active\n` +
                `Daily P&L: ${profitEmoji} ${(state.dailyLoss * 100).toFixed(2)}%\n` +
                `BTC Trend: ${state.btcTrend}`;

            ctx.reply(message, { parse_mode: 'Markdown' });
        } catch (err) {
            error('Telegram Status Error', err);
            ctx.reply('❌ Error fetching status');
        }
    });

    // 2. /pause logic
    bot.command('pause', async (ctx) => {
        try {
            await MarketState.updateOne({ _id: 'GLOBAL' }, { isTradingPaused: true });
            warn('🛑 TRADING PAUSED via Telegram');
            ctx.reply('🛑 *TRADING PAUSED* - No new entries will be taken.', { parse_mode: 'Markdown' });
        } catch (err) {
            ctx.reply('❌ Error pausing system');
        }
    });

    // 3. /resume logic
    bot.command('resume', async (ctx) => {
        try {
            await MarketState.updateOne({ _id: 'GLOBAL' }, { isTradingPaused: false });
            info('✅ TRADING RESUMED via Telegram');
            ctx.reply('✅ *TRADING RESUMED*', { parse_mode: 'Markdown' });
        } catch (err) {
            ctx.reply('❌ Error resuming system');
        }
    });

    // 4. /panic logic
    bot.command('panic', (ctx) => {
        ctx.reply('⚠️ *PANIC BUTTON*\nAre you sure you want to market sell EVERYTHING?\n\nType /confirm_panic to execute.', { parse_mode: 'Markdown' });
    });

    bot.command('confirm_panic', async (ctx) => {
        warn('🚨 PANIC SELL INITIATED via Telegram');
        ctx.reply('🚨 *INITIATING PANIC SELL* - Closing all positions...', { parse_mode: 'Markdown' });
        // Trigger generic Emergency.sellAll() logic here in future
    });

    // Start polling
    bot.launch(() => {
        info('🤖 Telegram Bot Started');
    }).catch(err => {
        error('Telegram Launch Error', err);
    });

    // Graceful stop
    process.once('SIGINT', () => bot.stop('SIGINT'));
    process.once('SIGTERM', () => bot.stop('SIGTERM'));

    return bot;
}

/**
 * Send an alert to the user (broadcast)
 * @param {string} message 
 */
export async function sendAlert(message) {
    if (!activeBot) {
        // warn('⚠️ Cannot send alert: Bot not active');
        return;
    }
    // Need a Chat ID. For now, we might need the user to start the bot first.
    // Telegraf doesn't store chat IDs automatically unless we save them.
    // For MVP, we presume the user has set a CHAT_ID in env or we log it.
    // Wait, typically we need a chat ID.
    // I'll log to console for now if no chat ID, but if I can get one from updates...
    // Let's assume the user starts the bot and we capture the ID or use ENV.
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (chatId) {
        try {
            await activeBot.telegram.sendMessage(chatId, message, { parse_mode: 'Markdown' });
        } catch (err) {
            error('Failed to send Telegram alert', err);
        }
    } else {
        warn('⚠️ No TELEGRAM_CHAT_ID provided. Alert logged only.');
        info(`[TELEGRAM ALERT]: ${message}`);
    }
}

export default startTelegramBot;
