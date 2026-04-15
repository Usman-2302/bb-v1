# Component: Daily Workflow
**Path:** `src/workers/`

## Purpose
Defines the scheduled tasks that keep the bot running autonomously.

## 1. Opportunity Scanner (Every 15 Min)
**File:** `src/workers/scanner.js`

```javascript
/* src/workers/scanner.js */
const cron = require('node-cron');
const EntrySystem = require('../entry_integration');
const RiskManager = require('../risk/RiskManager');

function startScanner() {
  // Run every 15 minutes: 00, 15, 30, 45
  cron.schedule('*/15 * * * *', async () => {
    console.log('🔍 Starting Market Scan...');
    
    // 1. Fetch Top 50 Coins
    const candidates = await fetchTop50();
    
    // 2. Score Each
    for (const coin of candidates) {
      const score = await EntrySystem.score(coin);
      
      if (score.action === 'BUY') {
        // 3. Risk Check
        const risk = await RiskManager.evaluateEntryRisk(coin);
        
        if (risk.approved) {
          await executeTrade(coin, risk.adjustments);
        }
      }
    }
  });
}
```

## 2. Daily Reset (00:00 UTC)
**File:** `src/procedures/dailyReset.js`

```javascript
/* src/procedures/dailyReset.js */
const cron = require('node-cron');
const MarketState = require('../models/MarketState');

function startDailyReset() {
  // Run at 00:00 UTC
  cron.schedule('0 0 * * *', async () => {
    console.log('📅 Performing Daily Reset...');
    
    const state = await MarketState.findOne({ _id: 'GLOBAL' });
    
    // 1. Reset Daily Loss Counter
    state.dailyStartBalance = await getAccountBalance();
    state.dailyLoss = 0;
    
    // 2. Recalculate Regime
    state.regime = await classifyMarketRegime();
    
    await state.save();
    
    // 3. Send Report
    await Telegram.sendDailyReport();
  }, {
    timezone: "UTC"
  });
}
```
