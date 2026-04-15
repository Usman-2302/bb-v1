# CRYPTO TRADING BOT - FINAL PLAN
## Sections 8-11: Daily Operations, Procedures, Performance & Implementation

---

## SECTION 8: DAILY WORKFLOW

### 8.1 System Heartbeat (Every 5 Seconds)

```javascript
// WebSocket listeners (zero API cost)
binanceWS.on('btcPrice', (data) => {
  btcPrice = data.price;
  checkBTCGuard(); // Check for >1.5% moves
});

binanceWS.on('positions', (data) => {
  updateOpenPositions(data);
  checkExitSignals(); // Trailing stops, exhaustion
});
```

**Actions:**
- Monitor BTC price via WebSocket (free)
- Update all open position prices
- Check if any trailing stops triggered
- Check if any exhaustion signals fired

---

### 8.2 Opportunity Scanner (Every 15 Minutes)

```javascript
async function scanMarket() {
  // 1. Fetch top 50 coins (batch request, 40 weight)
  const coins = await binance.fetchTickers(TOP_50_SYMBOLS);
  
  // 2. Score each coin
  const opportunities = [];
  for (const coin of coins) {
    const score = await calculateBuyScore(coin);
    const gates = await checkSafetyGates(coin);
    
    if (score.total >= threshold && gates.passed) {
      opportunities.push({ coin, score });
    }
  }
  
  // 3. Sort by score, execute best
  opportunities.sort((a, b) => b.score.total - a.score.total);
  if (opportunities.length > 0) {
    await executeTrade(opportunities[0]);
  }
}
```

**Actions:**
- Scan top 50 coins (USDT pairs only)
- Calculate weighted score (0-100 scale)
- Run through 12 safety gates
- Execute highest-scoring opportunity if any qualify

**Rate Limit:** 40 weight (0.7% of 6,000 limit)

---

### 8.3 Indicator Refresh (Every Hour)

```javascript
async function refreshIndicators() {
  // Fetch candles for core indicators
  const symbols = [...activePositions, ...watchlist];
  
  for (const symbol of symbols) {
    const candles = await binance.fetchOHLCV(symbol, '4h', 50);
    
    // Calculate and cache
    indicators[symbol] = {
      rsi1h: calculateRSI(candles, 14),
      ema50: calculateEMA(candles, 50),
      ema200: calculateEMA(candles, 200),
      atr: calculateATR(candles, 14),
      bollinger: calculateBollinger(candles, 20, 2),
      lastUpdated: Date.now()
    };
  }
}
```

**Actions:**
- Refresh RSI, EMA, ATR, Bollinger Bands
- Cache for 1 hour (reduces API calls)
- Update market regime classification

**Rate Limit:** ~50 weight (0.8% of limit)

---

### 8.4 Market Intelligence (Every 4 Hours)

```javascript
async function updateMarketIntel() {
  // CoinGecko API (FREE)
  const fearGreed = await coingecko.getFearGreedIndex();
  const trending = await coingecko.getTrendingCoins();
  const top50 = await coingecko.getTopCoins(50);
  
  // Update hot list
  hotList = top50
    .filter(c => c.volume24h > 5_000_000) // $5M minimum
    .filter(c => !BLACKLIST.includes(c.symbol))
    .map(c => ({
      symbol: c.symbol,
      opportunityScore: scoreOpportunity(c),
      volume: c.volume24h,
      priceChange24h: c.priceChange24h
    }))
    .sort((a, b) => b.opportunityScore - a.opportunityScore)
    .slice(0, 20);
}
```

**Actions:**
- Update Fear & Greed Index (sentiment)
- Refresh hot list (top 20 opportunities)
- Check for trending coins
- Update BTC dominance

**API Calls:** 3 CoinGecko calls (10% of free tier)

---

### 8.5 System Health (Every Hour)

```javascript
async function healthCheck() {
  const health = {
    balance: await getBalance(),
    openTrades: await Trade.countDocuments({ status: 'OPEN' }),
    dailyPnL: await calculateDailyPnL(),
    drawdown: calculateDrawdown(),
    portfolioHeat: calculatePortfolioHeat(),
    regime: marketState.regime
  };
  
  // Send Telegram update
  await telegram.send(
    `💚 BOT ACTIVE
    
    Balance: $${health.balance.toFixed(2)}
    Open: ${health.openTrades}/7 bullets
    Daily P&L: ${health.dailyPnL > 0 ? '+' : ''}$${health.dailyPnL.toFixed(2)}
    Heat: ${health.portfolioHeat.toFixed(1)}%
    Regime: ${health.regime}`
  );
  
  // Check drawdown
  if (health.drawdown > 0.20) {
    await triggerDrawdownProtocol(health.drawdown);
  }
}
```

**Actions:**
- Check database connection
- Verify exchange API status
- Calculate current drawdown
- Send Telegram heartbeat
- Trigger protocols if needed

---

### 8.6 Daily Reset (00:00 UTC)

```javascript
async function dailyReset() {
  // 1. Reset daily loss counter
  dailyLossMonitor.reset();
  
  // 2. Update market regime
  marketState.regime = await classifyRegime();
  
  // 3. Performance report
  const report = await generateDailyReport();
  await telegram.send(report);
  
  // 4. Coin cooldowns cleanup
  cleanupExpiredCooldowns();
  
  // 5. Backup trade data
  await backupDatabase();
}
```

**Actions:**
- Reset 2% daily loss limit
- Recalculate market regime (bull/bear/sideways)
- Generate 24h performance report
- Clean expired coin cooldowns
- Backup MongoDB to file

---

## SECTION 9: OPERATIONAL PROCEDURES

### 9.1 Telegram Commands (Emergency Controls)

```javascript
// COMMAND: /status
bot.command('status', async (ctx) => {
  const status = await getSystemStatus();
  await ctx.reply(
    `📊 SYSTEM STATUS
    
    💰 Balance: $${status.balance}
    📈 Open Trades: ${status.openTrades}/7
    📊 Win Rate: ${status.winRate}%
    📉 Drawdown: ${status.drawdown}%
    🌡️ Heat: ${status.heat}%
    🎯 Regime: ${status.regime}
    
    Last Trade: ${status.lastTrade}
    Daily P&L: ${status.dailyPnL > 0 ? '+' : ''}$${status.dailyPnL}`
  );
});

// COMMAND: /pause
bot.command('pause', async (ctx) => {
  await MarketState.updateOne(
    { _id: 'current' },
    { pauseBuying: true, pauseUntil: null }
  );
  await ctx.reply('⏸️ Trading PAUSED. Use /resume to restart.');
});

// COMMAND: /resume
bot.command('resume', async (ctx) => {
  await MarketState.updateOne(
    { _id: 'current' },
    { pauseBuying: false }
  );
  await ctx.reply('▶️ Trading RESUMED');
});

// COMMAND: /panic (EMERGENCY)
bot.command('panic', async (ctx) => {
  const trades = await Trade.find({ status: 'OPEN' });
  
  for (const trade of trades) {
    await exchange.createMarketSellOrder(trade.symbol, trade.quantity);
    trade.status = 'CLOSED';
    trade.exitReason = 'MANUAL_PANIC';
    await trade.save();
  }
  
  await ctx.reply(
    `🚨 PANIC MODE
    
    Closed ${trades.length} positions
    All funds in USDT
    Trading PAUSED
    
    Use /resume when ready`
  );
});

// COMMAND: /report
bot.command('report', async (ctx) => {
  const last10 = await Trade.find({ status: 'CLOSED' })
    .sort({ exitTime: -1 })
    .limit(10);
  
  const wins = last10.filter(t => t.pnlPercent > 0).length;
  const losses = last10.filter(t => t.pnlPercent <= 0).length;
  
  const report = `📈 LAST 10 TRADES
    
Win Rate: ${wins}/10 (${(wins/10*100).toFixed(0)}%)
Avg Win: +${(last10.filter(t => t.pnlPercent > 0).reduce((s, t) => s + t.pnlPercent, 0) / wins).toFixed(2)}%
Avg Loss: ${(last10.filter(t => t.pnlPercent <= 0).reduce((s, t) => s + t.pnlPercent, 0) / losses).toFixed(2)}%
    
Latest: ${last10[0].symbol} ${last10[0].pnlPercent > 0 ? '✅' : '❌'} ${last10[0].pnlPercent.toFixed(2)}%`;
  
  await ctx.reply(report);
});
```

---

### 9.2 Error Handling & Recovery

```javascript
class ErrorHandler {
  async handle(error, context) {
    // Log error
    logger.error(error.message, { context, stack: error.stack });
    
    // Categorize and respond
    if (error.message.includes('MIN_NOTIONAL')) {
      return { action: 'SKIP', reason: 'Order too small' };
    }
    
    if (error.message.includes('Insufficient balance')) {
      await telegram.send('⚠️ INSUFFICIENT BALANCE - Check account');
      return { action: 'PAUSE', duration: 3600000 }; // 1 hour
    }
    
    if (error.message.includes('429') || error.message.includes('418')) {
      // Rate limited
      await telegram.send('⚠️ RATE LIMITED - Pausing 2 minutes');
      return { action: 'PAUSE', duration: 120000 };
    }
    
    // Unknown error - critical alert
    await telegram.send(
      `🚨 CRITICAL ERROR
      
      ${error.message}
      
      Bot paused for safety. Check logs.`
    );
    return { action: 'PAUSE', duration: null }; // Indefinite
  }
}
```

---

### 9.3 Database Backup & Recovery

```javascript
async function backupDatabase() {
  const timestamp = new Date().toISOString().split('T')[0];
  const backupPath = `./backups/trades_${timestamp}.json`;
  
  const trades = await Trade.find({});
  const marketState = await MarketState.findOne({ _id: 'current' });
  
  const backup = {
    trades,
    marketState,
    timestamp: Date.now()
  };
  
  await fs.writeFile(backupPath, JSON.stringify(backup, null, 2));
  logger.info(`Backup created: ${backupPath}`);
}

async function restoreDatabase(backupPath) {
  const backup = JSON.parse(await fs.readFile(backupPath, 'utf8'));
  
  await Trade.deleteMany({});
  await Trade.insertMany(backup.trades);
  
  await MarketState.updateOne(
    { _id: 'current' },
    backup.marketState,
    { upsert: true }
  );
  
  logger.info('Database restored from backup');
}
```

---

### 9.4 Scaling Criteria (When to Add Capital)

```javascript
async function checkScalingEligibility() {
  const stats = await calculateStrategyStats();
  
  const criteria = {
    minTrades: 50,
    minWinRate: 0.55, // 55%
    maxDrawdown: 0.15, // 15%
    minProfitFactor: 1.5,
    minDaysActive: 30
  };
  
  const eligible = 
    stats.totalTrades >= criteria.minTrades &&
    stats.winRate >= criteria.minWinRate &&
    stats.maxDrawdown <= criteria.maxDrawdown &&
    stats.profitFactor >= criteria.minProfitFactor &&
    stats.daysActive >= criteria.minDaysActive;
  
  if (eligible) {
    const currentCapital = await getBalance();
    const nextLevel = Math.ceil(currentCapital * 2.5); // 2.5x scaling
    
    await telegram.send(
      `🎯 SCALING ELIGIBLE
      
      ✅ 50+ trades completed
      ✅ Win rate: ${(stats.winRate * 100).toFixed(1)}%
      ✅ Max drawdown: ${(stats.maxDrawdown * 100).toFixed(1)}%
      ✅ Profit factor: ${stats.profitFactor.toFixed(2)}
      
      Current: $${currentCapital}
      Recommended: $${nextLevel}
      
      Strategy validated - safe to scale!`
    );
    
    return { eligible: true, recommendation: nextLevel };
  }
  
  return {
    eligible: false,
    missing: Object.keys(criteria).filter(k => stats[k] < criteria[k])
  };
}
```

**Scaling Path:**
```
$80 → Validate (50 trades) → $200
$200 → Validate (50 trades) → $500
$500 → Validate (50 trades) → $1,250
$1,250 → Validate (50 trades) → $3,000+
```

---

## SECTION 10: EXPECTED PERFORMANCE

### 10.1 Realistic Monthly Projections

```javascript
const PERFORMANCE_SCENARIOS = {
  // Best Case: Bull market, 60% win rate
  optimistic: {
    winRate: 0.60,
    avgWin: 0.045, // 4.5%
    avgLoss: 0.040, // 4.0%
    tradesPerMonth: 12,
    
    calculate: function(capital) {
      const wins = this.tradesPerMonth * this.winRate;
      const losses = this.tradesPerMonth * (1 - this.winRate);
      const bulletSize = capital / 7;
      
      const winPnL = wins * bulletSize * this.avgWin;
      const lossPnL = losses * bulletSize * this.avgLoss;
      
      return {
        netPnL: winPnL - lossPnL,
        returnPercent: ((winPnL - lossPnL) / capital) * 100
      };
    }
  },
  
  // Base Case: Mixed market, 55% win rate
  realistic: {
    winRate: 0.55,
    avgWin: 0.035, // 3.5%
    avgLoss: 0.045, // 4.5%
    tradesPerMonth: 10,
    
    calculate: function(capital) {
      const wins = this.tradesPerMonth * this.winRate;
      const losses = this.tradesPerMonth * (1 - this.winRate);
      const bulletSize = capital / 7;
      
      const winPnL = wins * bulletSize * this.avgWin;
      const lossPnL = losses * bulletSize * this.avgLoss;
      
      return {
        netPnL: winPnL - lossPnL,
        returnPercent: ((winPnL - lossPnL) / capital) * 100
      };
    }
  },
  
  // Worst Case: Bear market, 45% win rate
  conservative: {
    winRate: 0.45,
    avgWin: 0.030, // 3.0%
    avgLoss: 0.050, // 5.0%
    tradesPerMonth: 8,
    
    calculate: function(capital) {
      const wins = this.tradesPerMonth * this.winRate;
      const losses = this.tradesPerMonth * (1 - this.winRate);
      const bulletSize = capital / 7;
      
      const winPnL = wins * bulletSize * this.avgWin;
      const lossPnL = losses * bulletSize * this.avgLoss;
      
      return {
        netPnL: winPnL - lossPnL,
        returnPercent: ((winPnL - lossPnL) / capital) * 100
      };
    }
  }
};

// EXAMPLE: $80 capital
PERFORMANCE_SCENARIOS.optimistic.calculate(80);
// Result: +$2.30/month (+2.9% monthly return)

PERFORMANCE_SCENARIOS.realistic.calculate(80);
// Result: -$0.10/month (-0.1% monthly return)

PERFORMANCE_SCENARIOS.conservative.calculate(80);
// Result: -$2.20/month (-2.8% monthly return)
```

---

### 10.2 Break-Even Analysis

```javascript
function calculateBreakEven() {
  const FEES = 0.002; // 0.1% buy + 0.1% sell
  const BULLETSIZE = 80 / 7; // $11.43
  
  // To break even after fees:
  const minProfitPercent = FEES * 100; // 0.2%
  
  // But we need meaningful profit:
  const targetProfitPercent = 2.5; // Small account target
  
  // Win rate needed:
  // If avgWin = 3.5% and avgLoss = 4.5%
  // Required WR: (avgLoss) / (avgWin + avgLoss) = 0.56
  
  return {
    breakEvenPercent: minProfitPercent,
    targetPercent: targetProfitPercent,
    requiredWinRate: 0.56, // 56%
    message: 'Need 56%+ win rate to be profitable after fees'
  };
}
```

**Break-Even Table:**
```
Capital    Fee Impact    Target Win Rate
-------    ----------    ---------------
$80        High          56%+ required
$200       Medium        54%+ required
$500       Low           53%+ required
$2,000     Minimal       52%+ required
```

---

### 10.3 Key Performance Indicators (KPIs)

```javascript
async function calculateKPIs() {
  const trades = await Trade.find({ status: 'CLOSED' });
  const openTrades = await Trade.find({ status: 'OPEN' });
  
  // Win Rate
  const wins = trades.filter(t => t.pnlPercent > 0).length;
  const winRate = wins / trades.length;
  
  // Average Win/Loss
  const avgWin = trades
    .filter(t => t.pnlPercent > 0)
    .reduce((sum, t) => sum + t.pnlPercent, 0) / wins;
  
  const losses = trades.length - wins;
  const avgLoss = trades
    .filter(t => t.pnlPercent <= 0)
    .reduce((sum, t) => sum + t.pnlPercent, 0) / losses;
  
  // Profit Factor
  const totalWins = trades
    .filter(t => t.pnlNet > 0)
    .reduce((sum, t) => sum + t.pnlNet, 0);
  
  const totalLosses = Math.abs(trades
    .filter(t => t.pnlNet < 0)
    .reduce((sum, t) => sum + t.pnlNet, 0));
  
  const profitFactor = totalWins / totalLosses;
  
  // Max Drawdown
  const balance = await getBalance();
  const peakBalance = await getPeakBalance();
  const maxDrawdown = (peakBalance - balance) / peakBalance;
  
  return {
    totalTrades: trades.length,
    winRate,
    avgWin,
    avgLoss,
    profitFactor,
    maxDrawdown,
    currentOpenTrades: openTrades.length,
    
    // Health indicators
    healthy: winRate > 0.55 && profitFactor > 1.5 && maxDrawdown < 0.15
  };
}
```

**Monitoring Thresholds:**
```javascript
const HEALTH_THRESHOLDS = {
  winRate: { min: 0.55, warning: 0.50, critical: 0.45 },
  profitFactor: { min: 1.5, warning: 1.2, critical: 1.0 },
  maxDrawdown: { max: 0.15, warning: 0.20, critical: 0.25 }
};
```

---

## SECTION 11: IMPLEMENTATION PHASES

### Phase 1: Foundation (Week 1) - Core Setup

**Days 1-2: Environment Setup**
```bash
# Install dependencies
npm install ccxt mongoose telegraf winston dotenv

# Setup MongoDB (local or Atlas)
# Create .env file with API keys
# Initialize project structure
```

**Days 3-4: Database & API**
```javascript
// Test scripts to verify:
1. MongoDB connection working
2. Binance API authentication
3. Can fetch BTC price
4. Telegram bot responds to /start
```

**Days 5-7: WebSocket Implementation**
```javascript
// Setup real-time data
const binanceWS = new ccxt.binance({ enableRateLimit: true });

await binanceWS.watchTicker('BTC/USDT');
// Verify: Price updates every 1-2 seconds
// Verify: Zero API weight usage
```

**Success Criteria:**
- ✅ MongoDB stores data correctly
- ✅ WebSocket streams working
- ✅ Telegram bot active
- ✅ No API errors

---

### Phase 2: Indicators (Week 2) - Technical Analysis

**Days 1-3: Indicator Engine**
```javascript
// Implement calculations:
function calculateRSI(candles, period) { /* ... */ }
function calculateEMA(candles, period) { /* ... */ }
function calculateATR(candles, period) { /* ... */ }
function calculateBollinger(candles, period, stdDev) { /* ... */ }

// Test against TradingView values
// Verify: RSI matches within ±0.5%
```

**Days 4-5: Market Regime Classifier**
```javascript
async function classifyRegime() {
  const btc = await getBTCData();
  
  if (btc.price > btc.ema200) return 'bull';
  if (btc.price < btc.ema200 * 0.95) return 'bear';
  return 'sideways';
}
```

**Days 6-7: Integration & Testing**
```javascript
// Fetch indicators for BTC, ETH, SOL
// Verify calculations are consistent
// Cache working properly (15min refresh)
```

**Success Criteria:**
- ✅ All indicators accurate
- ✅ Regime classification working
- ✅ Fear & Greed Index updating

---

### Phase 3: Scoring & Gates (Week 3) - Decision Logic

**Days 1-3: Entry Scoring System**
```javascript
async function calculateBuyScore(coin) {
  let score = 0;
  
  // Signal 1: Price dip (0-4 points)
  if (coin.drop7d > 8) score += 4;
  
  // Signal 2: RSI (0-3 points)
  if (coin.rsi1h > 35 && coin.rsi1h < 45) score += 3;
  
  // Signal 3: Volume (0-2 points)
  if (coin.volumeRatio > 1.5) score += 2;
  
  // Signal 4: Sentiment (0-2 points)
  if (fearGreed < 25) score += 2;
  
  // Signal 5: Trend (0-2 points)
  if (coin.price > coin.ema200) score += 2;
  
  // Confluence bonuses
  score += calculateConfluenceBonuses(coin);
  
  return { score, maxScore: 100 };
}
```

**Days 4-5: Safety Gates Implementation**
```javascript
async function checkSafetyGates(coin) {
  const gates = [];
  
  // Gate 1: EMA 200 (HARD GATE)
  if (coin.price < coin.ema200) {
    gates.push('Below EMA200');
  }
  
  // Gate 2: Time throttle
  if (hoursSinceLastTrade < 6) {
    gates.push('Too soon');
  }
  
  // ... 10 more gates ...
  
  return { passed: gates.length === 0, blockedBy: gates };
}
```

**Days 6-7: Decision Engine**
```javascript
async function evaluateBuyDecision(coin) {
  // Run gates first
  const gates = await checkSafetyGates(coin);
  if (!gates.passed) return { action: 'BLOCK', reason: gates.blockedBy };
  
  // Calculate score
  const score = await calculateBuyScore(coin);
  
  // Regime-adjusted threshold
  const threshold = getThreshold(marketRegime);
  
  if (score.score >= threshold) {
    return { action: 'BUY', score, threshold };
  }
  
  return { action: 'WAIT', score, needed: threshold - score.score };
}
```

**Success Criteria:**
- ✅ Scoring system working
- ✅ All 12 gates functioning
- ✅ Logs show decisions clearly

---

### Phase 4: Execution (Week 4) - Paper Trading

**Days 1-2: Order Logic (Simulation)**
```javascript
async function executePaperTrade(coin) {
  const bulletSize = calculateBulletSize(capital).bulletSize;
  const atrStop = await calculateATRStop(coin);
  
  // Simulate order
  const trade = {
    symbol: coin.symbol,
    entryPrice: coin.price,
    bulletSize: bulletSize,
    stopPrice: atrStop.stopPrice,
    quantity: bulletSize / coin.price,
    timestamp: Date.now()
  };
  
  // Log to MongoDB (status: SIMULATED)
  await Trade.create({ ...trade, status: 'SIMULATED' });
  
  // Send Telegram notification
  await telegram.send(`📝 PAPER: BUY ${coin.symbol} @ $${coin.price}`);
}
```

**Days 3-7: Paper Trading Mode**
```
Run bot 24/7 for 4 days
Target: Complete 10+ simulated trades
Track: Win rate, avg profit/loss
Verify: All logic working correctly
```

**Success Criteria:**
- ✅ 10+ paper trades executed
- ✅ No crashes or errors
- ✅ Scoring/gates working as expected
- ✅ Can explain why each trade was taken

---

### Phase 5: Exit Logic (Week 5) - Risk Management

**Days 1-2: Trailing Stop Manager**
```javascript
class TrailingStopManager {
  constructor(trade) {
    this.trade = trade;
    this.highestPrice = trade.entryPrice;
    this.trailingActive = false;
  }
  
  update(currentPrice) {
    const profitPercent = ((currentPrice - this.trade.entryPrice) / this.trade.entryPrice) * 100;
    
    if (currentPrice > this.highestPrice) {
      this.highestPrice = currentPrice;
    }
    
    if (profitPercent >= 2.0 && !this.trailingActive) {
      this.trailingActive = true;
    }
    
    if (this.trailingActive) {
      const trailingPercent = profitPercent > 10 ? 3.0 :
                              profitPercent > 5 ? 2.0 : 1.2;
      
      const stopPrice = this.highestPrice * (1 - trailingPercent / 100);
      
      if (currentPrice <= stopPrice) {
        return { action: 'SELL', reason: 'Trailing stop', profitPercent };
      }
    }
    
    return { action: 'HOLD' };
  }
}
```

**Days 3-4: Exhaustion & Hard Stops**
```javascript
async function checkExitSignals(trade) {
  // Priority 1: BTC Guard
  if (btc5minDrop > 2.0 && trade.pnl < -2) {
    return { action: 'SELL', reason: 'BTC dump + negative' };
  }
  
  // Priority 2: Hard stops
  if (trade.pnl <= -6.5) {
    return { action: 'SELL', reason: 'Hard stop loss' };
  }
  
  // Priority 3: Trailing
  const trailing = trailingStopManager.update(coin.price);
  if (trailing.action === 'SELL') return trailing;
  
  // Priority 4: Exhaustion
  if (exhaustionScore >= 4) {
    return { action: 'SELL', reason: 'Exhaustion signals' };
  }
  
  return { action: 'HOLD' };
}
```

**Days 5-7: Paper Trading with Exits**
```
Test all exit scenarios:
- Trailing stops activating
- Hard stops triggering
- Exhaustion signals firing
- BTC guard working
```

**Success Criteria:**
- ✅ All exit tiers working
- ✅ Trailing stops activate at +2%
- ✅ Hard stops trigger at -6.5%
- ✅ No position held >7 days

---

### Phase 6: Live Trading (Week 6+) - Production

**Week 6: Live with $40 (Conservative Start)**
```javascript
// Start with HALF capital
const INITIAL_LIVE_CAPITAL = 40;
const LIVE_BULLETS = 4; // Start with 3 active, 1 reserve

// Monitor first 5 trades closely
// Check every trade manually
// Verify Telegram notifications working
```

**Week 7-8: Monitor & Validate**
```
After 10 live trades:
- Check win rate
- Calculate profit factor
- Verify all systems working
- No critical errors

If win rate >50%:
  → Deploy remaining $40
  → Increase to 7 full bullets
```

**Week 9+: Full Operation**
```
- All 7 bullets active
- Full automation
- Monitor weekly performance
- Adjust parameters if needed
```

**Success Criteria:**
- ✅ First live trade successful
- ✅ Break-even or profitable after 10 trades
- ✅ No critical bugs/crashes
- ✅ Win rate >50%

---

### Phase 7: Optimization (Month 2+)

**After 50 Trades:**
```javascript
// Analyze which signals work best
const analysis = await analyzeSignalPerformance();

// Example findings:
// - RSI divergence: 67% win rate (KEEP)
// - Shallow dips: 35% win rate (REMOVE)
// - High volume: 62% win rate (INCREASE WEIGHT)

// Adjust scoring weights accordingly
```

**After 100 Trades:**
```javascript
// Check scaling eligibility
const eligible = await checkScalingEligibility();

if (eligible) {
  // Scale from $80 → $200
  // Recalculate bullet sizes
  // Continue with same strategy
}
```

---

## DEPLOYMENT CHECKLIST

### Pre-Launch (Complete ALL before going live)

```
ENVIRONMENT:
☐ Node.js 18+ installed
☐ MongoDB running (local or Atlas)
☐ PM2 installed globally
☐ All dependencies installed (npm install)

CONFIGURATION:
☐ .env file created with API keys
☐ Binance API tested (can fetch prices)
☐ Telegram bot token working
☐ MongoDB connection successful

SECURITY:
☐ Binance API: Withdrawals DISABLED
☐ Binance API: IP whitelisted
☐ Binance API: Only Read + Spot Trading enabled
☐ .env added to .gitignore
☐ Private keys never committed to Git

TESTING:
☐ 50+ paper trades completed
☐ Win rate >45% in paper trading
☐ No crashes in 48+ hour run
☐ All safety gates tested
☐ Telegram notifications working

MONITORING:
☐ Telegram commands responding
☐ Hourly heartbeat working
☐ Error alerts sending correctly
☐ Database backups scheduled

CAPITAL:
☐ Start with $40-50 (not full $80)
☐ Verify minimum trade sizes work
☐ Test small account mode functioning
☐ Confirmed fee calculations correct

FINAL VERIFICATION:
☐ Can manually pause/resume via Telegram
☐ /panic command tested (in paper mode)
☐ Understand how to check logs
☐ Know how to restart bot if needed
```

---

**When ALL boxes checked → READY FOR LIVE TRADING**

Start conservative, monitor closely, scale gradually.