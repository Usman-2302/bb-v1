# Component: Telegram Bot Interface
**Path:** `src/interface/telegram.js`

## Purpose
The primary UI for the bot. Allows monitoring and emergency intervention.

## Commands

```javascript
// src/interface/telegram.js

const { Telegraf } = require('telegraf');
const bot = new Telegraf(process.env.TELEGRAM_TOKEN);
const MarketState = require('../models/MarketState');

function setupBot() {
  // 1. Status Command
  bot.command('status', async (ctx) => {
    const state = await MarketState.findOne({ _id: 'GLOBAL' });
    const profitEmoji = state.dailyLoss >= 0 ? '🟢' : '🔴';
    
    ctx.reply(
      `📊 *SYSTEM STATUS*\n\n` +
      `Regime: ${state.regime.toUpperCase()}\n` +
      `Bullets: ${state.activeBullets}/7 Active\n` +
      `Daily P&L: ${profitEmoji} ${(state.dailyLoss * 100).toFixed(2)}%\n\n` +
      `Heat: 3.5% (Safe)\n` +
      `BTC Trend: ${state.btcTrend}`
    , { parse_mode: 'Markdown' });
  });

  // 2. Emergency Pause
  bot.command('pause', async (ctx) => {
    await MarketState.updateOne({ _id: 'GLOBAL' }, { isTradingPaused: true });
    ctx.reply('🛑 *TRADING PAUSED* - No new entries will be taken.', { parse_mode: 'Markdown' });
  });

  // 3. Resume
  bot.command('resume', async (ctx) => {
    await MarketState.updateOne({ _id: 'GLOBAL' }, { isTradingPaused: false });
    ctx.reply('✅ *TRADING RESUMED*', { parse_mode: 'Markdown' });
  });

  // 4. Panic Button (Close All)
  bot.command('panic', async (ctx) => {
    ctx.reply('⚠️ Are you sure? Type /confirm_panic to sell everything.');
  });
  
  bot.command('confirm_panic', async (ctx) => {
    ctx.reply('🚨 *INITIATING PANIC SELL* - Closing all positions...', { parse_mode: 'Markdown' });
    // Trigger logic to market sell all open trades
    // ...
  });

  bot.launch();
  console.log('🤖 Telegram Bot Started');
}

module.exports = setupBot;
```
