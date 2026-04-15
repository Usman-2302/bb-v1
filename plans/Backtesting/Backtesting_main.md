# BulletBrain Backtesting & Optimization Plan
## Professional Strategy Validation Framework

---

## 📋 EXECUTIVE SUMMARY

### Goals
1. **Validate** BulletBrain's architecture with 2-3 years historical data
2. **Identify** best-performing parameters and weak signals
3. **Optimize** thresholds based on real market behavior
4. **Prove** profitability before risking real capital

### Scope
- **Coins:** Top 10 by market cap (BTC, ETH, BNB, SOL, XRP, ADA, DOGE, MATIC, DOT, LINK)
- **Timeframe:** January 2022 - January 2025 (3 years)
- **Test Periods:** 1 week, 1 month, 3 months, 6 months, 1 year, full 3 years
- **Capital:** Simulated $80 → $500 → $2,000 (test scaling)

---

## 🎯 MASTER PLAN: 6 PHASES

```
Phase 1: Data Acquisition (1-2 days)
    ↓
Phase 2: Backtest Engine Core (3-4 days)
    ↓
Phase 3: Realistic Simulation (2-3 days)
    ↓
Phase 4: Performance Analysis (2 days)
    ↓
Phase 5: Parameter Optimization (3-5 days)
    ↓
Phase 6: Strategy Refinement (ongoing)
```

**Total Timeline:** 2-3 weeks for complete validation

---

## PHASE 1: DATA ACQUISITION

### Step 1.1: Define Data Requirements

**What We Need:**
```javascript
// Data specification
const DATA_SPEC = {
  timeframe: '4h',           // Primary analysis timeframe
  period: '3 years',         // 2022-01-01 to 2025-01-01
  coins: [
    'BTC/USDT', 'ETH/USDT', 'BNB/USDT', 'SOL/USDT', 'XRP/USDT',
    'ADA/USDT', 'DOGE/USDT', 'MATIC/USDT', 'DOT/USDT', 'LINK/USDT'
  ],
  
  // Supporting timeframes for multi-TF analysis
  supportingTimeframes: ['1h', '1d'],
  
  // Approximate candles per coin:
  // 3 years × 365 days × 6 candles/day (4h) = ~6,570 candles
  
  totalDataSize: '10 coins × 6,570 candles × 3 TFs = ~200,000 candles'
};
```

### Step 1.2: Data Download Script

**File:** `src/tools/dataDownloader.js`

```javascript
import ccxt from 'ccxt';
import fs from 'fs/promises';
import path from 'path';

class HistoricalDataDownloader {
  constructor() {
    this.exchange = new ccxt.binance({ enableRateLimit: true });
    this.dataDir = './data/historical';
  }
  
  async downloadCoinData(symbol, timeframe, startDate, endDate) {
    console.log(`📥 Downloading ${symbol} ${timeframe} from ${startDate} to ${endDate}`);
    
    const allCandles = [];
    let since = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();
    
    while (since < end) {
      try {
        const candles = await this.exchange.fetchOHLCV(
          symbol, 
          timeframe, 
          since, 
          1000 // Binance limit
        );
        
        if (candles.length === 0) break;
        
        allCandles.push(...candles);
        since = candles[candles.length - 1][0] + 1;
        
        console.log(`  📊 Downloaded ${allCandles.length} candles...`);
        
        // Rate limit protection
        await this.sleep(this.exchange.rateLimit);
        
      } catch (error) {
        console.error(`❌ Error downloading ${symbol}:`, error.message);
        await this.sleep(5000);
      }
    }
    
    return allCandles;
  }
  
  async saveToFile(symbol, timeframe, candles) {
    const filename = `${symbol.replace('/', '_')}_${timeframe}.json`;
    const filepath = path.join(this.dataDir, filename);
    
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.writeFile(filepath, JSON.stringify(candles, null, 2));
    
    console.log(`✅ Saved ${candles.length} candles to ${filepath}`);
  }
  
  async downloadAll() {
    const coins = ['BTC/USDT', 'ETH/USDT', 'BNB/USDT', 'SOL/USDT', 'XRP/USDT'];
    const timeframes = ['4h', '1h', '1d'];
    const startDate = '2022-01-01';
    const endDate = '2025-01-15';
    
    for (const coin of coins) {
      for (const tf of timeframes) {
        const candles = await this.downloadCoinData(coin, tf, startDate, endDate);
        await this.saveToFile(coin, tf, candles);
      }
    }
    
    console.log('✅ All data downloaded');
  }
  
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Run
const downloader = new HistoricalDataDownloader();
downloader.downloadAll().catch(console.error);
```

**Expected Output:**
```
data/historical/
├── BTC_USDT_4h.json    (6,570 candles)
├── BTC_USDT_1h.json    (26,280 candles)
├── BTC_USDT_1d.json    (1,095 candles)
├── ETH_USDT_4h.json
├── ETH_USDT_1h.json
└── ... (30 files total)
```

### Step 1.3: Data Validation

**File:** `src/tools/validateData.js`

```javascript
async function validateHistoricalData() {
  const files = await fs.readdir('./data/historical');
  
  for (const file of files) {
    const data = JSON.parse(await fs.readFile(`./data/historical/${file}`));
    
    // Check for gaps
    const gaps = findGaps(data);
    if (gaps.length > 0) {
      console.warn(`⚠️ ${file}: ${gaps.length} gaps found`);
    }
    
    // Check for nulls
    const nulls = data.filter(c => c[4] === null || c[4] === undefined);
    if (nulls.length > 0) {
      console.error(`❌ ${file}: ${nulls.length} null candles`);
    }
    
    console.log(`✅ ${file}: ${data.length} candles, ${gaps.length} gaps`);
  }
}

function findGaps(candles) {
  const gaps = [];
  for (let i = 1; i < candles.length; i++) {
    const expectedTime = candles[i-1][0] + getInterval('4h');
    if (candles[i][0] !== expectedTime) {
      gaps.push({ index: i, gap: candles[i][0] - expectedTime });
    }
  }
  return gaps;
}
```

---

## PHASE 2: BACKTEST ENGINE CORE

### Step 2.1: Architecture Design

**Key Components:**
```
BacktestEngine
├── DataLoader (loads historical candles)
├── IndicatorCalculator (calculates RSI, EMA, etc.)
├── ScoringEngine (evaluates entry opportunities)
├── GateValidator (checks all 12 safety gates)
├── TradeSimulator (simulates order execution)
├── PositionTracker (tracks open trades)
├── ExitManager (handles exits with all tiers)
└── PerformanceMetrics (calculates results)
```

### Step 2.2: Core Backtest Engine

**File:** `src/tools/backtestEngine.js`

```javascript
import fs from 'fs/promises';
import { calculateRSI, calculateEMA, calculateATR, calculateBollinger } from '../utils/indicators.js';

class BacktestEngine {
  constructor(config) {
    this.config = {
      initialCapital: config.initialCapital || 80,
      startDate: config.startDate,
      endDate: config.endDate,
      coins: config.coins,
      ...config
    };
    
    this.state = {
      capital: this.config.initialCapital,
      peakCapital: this.config.initialCapital,
      openTrades: [],
      closedTrades: [],
      currentDate: null
    };
  }
  
  async loadData(symbol, timeframe) {
    const filename = `./data/historical/${symbol.replace('/', '_')}_${timeframe}.json`;
    const data = JSON.parse(await fs.readFile(filename));
    
    // Filter by date range
    return data.filter(candle => {
      const time = new Date(candle[0]);
      return time >= this.config.startDate && time <= this.config.endDate;
    });
  }
  
  async run() {
    console.log('🚀 Starting backtest...\n');
    console.log(`Capital: $${this.state.capital}`);
    console.log(`Period: ${this.config.startDate} to ${this.config.endDate}`);
    console.log(`Coins: ${this.config.coins.join(', ')}\n`);
    
    // Load all data
    const dataMap = new Map();
    for (const coin of this.config.coins) {
      const candles = await this.loadData(coin, '4h');
      dataMap.set(coin, candles);
    }
    
    // Get unified timeline (all timestamps)
    const timeline = this.createUnifiedTimeline(dataMap);
    
    // Simulate trading day by day
    for (const timestamp of timeline) {
      this.state.currentDate = new Date(timestamp);
      
      // Update current prices
      const currentPrices = this.getCurrentPrices(dataMap, timestamp);
      
      // Check exits first
      await this.checkExits(currentPrices);
      
      // Scan for entry opportunities
      await this.scanForEntries(dataMap, timestamp, currentPrices);
      
      // Log progress every 100 candles
      if (timeline.indexOf(timestamp) % 100 === 0) {
        this.logProgress();
      }
    }
    
    // Close remaining positions
    this.closeAllPositions();
    
    // Generate report
    return this.generateReport();
  }
  
  createUnifiedTimeline(dataMap) {
    const allTimestamps = new Set();
    
    for (const candles of dataMap.values()) {
      candles.forEach(c => allTimestamps.add(c[0]));
    }
    
    return Array.from(allTimestamps).sort((a, b) => a - b);
  }
  
  getCurrentPrices(dataMap, timestamp) {
    const prices = {};
    
    for (const [symbol, candles] of dataMap.entries()) {
      const candle = candles.find(c => c[0] === timestamp);
      if (candle) {
        prices[symbol] = candle[4]; // close price
      }
    }
    
    return prices;
  }
  
  async scanForEntries(dataMap, timestamp, currentPrices) {
    for (const [symbol, candles] of dataMap.entries()) {
      // Get candles up to current time
      const historicalCandles = candles.filter(c => c[0] <= timestamp);
      
      if (historicalCandles.length < 200) continue; // Need enough data for EMA 200
      
      // Calculate indicators
      const indicators = this.calculateIndicators(historicalCandles);
      
      // Score this opportunity
      const score = this.scoreOpportunity(symbol, indicators, currentPrices[symbol]);
      
      // Check gates
      const gatesPassed = this.checkGates(symbol, indicators, score);
      
      if (gatesPassed && score.total >= this.config.entryThreshold) {
        // Execute trade
        this.executeTrade(symbol, currentPrices[symbol], indicators, timestamp);
      }
    }
  }
  
  calculateIndicators(candles) {
    const closes = candles.map(c => c[4]);
    const highs = candles.map(c => c[2]);
    const lows = candles.map(c => c[3]);
    
    return {
      rsi1h: calculateRSI(closes, 14),
      rsi4h: calculateRSI(closes, 14),
      ema50: calculateEMA(closes, 50),
      ema200: calculateEMA(closes, 200),
      atr: calculateATR(candles, 14),
      bollinger: calculateBollinger(closes, 20, 2)
    };
  }
  
  scoreOpportunity(symbol, indicators, currentPrice) {
    // Implement your 4-strategy scoring here
    // This is a simplified version
    let score = 0;
    const signals = [];
    
    // Strategy 1: Bollinger
    const bbp = ((currentPrice - indicators.bollinger.lower) / 
                 (indicators.bollinger.upper - indicators.bollinger.lower)) * 100;
    if (bbp < 15) {
      score += 7;
      signals.push('Bollinger oversold');
    }
    
    // Strategy 2: Volume (skip in backtest - not available in OHLCV)
    
    // Strategy 3: RSI
    if (indicators.rsi4h > 35 && indicators.rsi4h < 50) {
      score += 8;
      signals.push('RSI recovering');
    }
    
    // Strategy 4: Support (simplified)
    const recent20 = /* get last 20 candles */;
    const low20 = Math.min(...recent20.map(c => c[3]));
    if (Math.abs(currentPrice - low20) / low20 < 0.02) {
      score += 6;
      signals.push('Near support');
    }
    
    return { total: score, signals };
  }
  
  checkGates(symbol, indicators, score) {
    // Gate 1: EMA 200
    if (currentPrice < indicators.ema200) return false;
    
    // Gate 4: Portfolio heat
    const openRisk = this.calculatePortfolioHeat();
    if (openRisk > 0.08 * this.state.capital) return false;
    
    // Gate 5: Bullet availability
    const bulletConfig = this.calculateBullets(this.state.capital);
    if (this.state.openTrades.length >= bulletConfig.active) return false;
    
    // Gate 6: No duplicates
    if (this.state.openTrades.some(t => t.symbol === symbol)) return false;
    
    // ... other gates
    
    return true;
  }
  
  executeTrade(symbol, price, indicators, timestamp) {
    const bulletConfig = this.calculateBullets(this.state.capital);
    const bulletSize = bulletConfig.bulletSize;
    
    // Calculate ATR stop
    const atrStop = price - (2 * indicators.atr);
    const stopPercent = ((price - atrStop) / price) * 100;
    const boundedStop = Math.max(2, Math.min(8, stopPercent));
    const finalStopPrice = price * (1 - boundedStop / 100);
    
    const trade = {
      id: this.state.closedTrades.length + this.state.openTrades.length + 1,
      symbol,
      entryPrice: price,
      entryTime: timestamp,
      quantity: bulletSize / price,
      stopPrice: finalStopPrice,
      highestPrice: price,
      trailingActive: false,
      status: 'OPEN'
    };
    
    this.state.openTrades.push(trade);
    this.state.capital -= bulletSize;
    
    console.log(`📈 BUY ${symbol} @ $${price} (Stop: $${finalStopPrice.toFixed(2)})`);
  }
  
  async checkExits(currentPrices) {
    for (const trade of [...this.state.openTrades]) {
      const currentPrice = currentPrices[trade.symbol];
      if (!currentPrice) continue;
      
      const profitPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
      
      // Update highest price
      if (currentPrice > trade.highestPrice) {
        trade.highestPrice = currentPrice;
      }
      
      // Tier 3: Hard stop
      if (currentPrice <= trade.stopPrice) {
        this.exitTrade(trade, currentPrice, 'STOP_LOSS');
        continue;
      }
      
      // Tier 2: Trailing stop
      if (profitPercent >= 2.0) {
        trade.trailingActive = true;
      }
      
      if (trade.trailingActive) {
        const trailPercent = profitPercent > 10 ? 3.0 : profitPercent > 5 ? 2.0 : 1.2;
        const trailStop = trade.highestPrice * (1 - trailPercent / 100);
        
        if (currentPrice <= trailStop) {
          this.exitTrade(trade, currentPrice, 'TRAILING_STOP');
          continue;
        }
      }
      
      // Tier 1: Partial exit (simplified - just tracking, not executing)
      // ... implement if needed
    }
  }
  
  exitTrade(trade, exitPrice, reason) {
    const profitDollars = (exitPrice - trade.entryPrice) * trade.quantity;
    const profitPercent = ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
    
    // Apply fees
    const fees = (trade.entryPrice * trade.quantity * 0.001) + (exitPrice * trade.quantity * 0.001);
    const netProfit = profitDollars - fees;
    
    trade.exitPrice = exitPrice;
    trade.exitTime = this.state.currentDate;
    trade.exitReason = reason;
    trade.profitDollars = netProfit;
    trade.profitPercent = profitPercent;
    trade.status = 'CLOSED';
    
    this.state.capital += (exitPrice * trade.quantity);
    
    // Update peak capital
    if (this.state.capital > this.state.peakCapital) {
      this.state.peakCapital = this.state.capital;
    }
    
    this.state.closedTrades.push(trade);
    this.state.openTrades = this.state.openTrades.filter(t => t.id !== trade.id);
    
    const emoji = netProfit > 0 ? '✅' : '❌';
    console.log(`${emoji} EXIT ${trade.symbol} @ $${exitPrice} | P&L: ${netProfit > 0 ? '+' : ''}$${netProfit.toFixed(2)} (${profitPercent.toFixed(2)}%) | ${reason}`);
  }
  
  closeAllPositions() {
    // Force close remaining at last known price
    for (const trade of this.state.openTrades) {
      this.exitTrade(trade, trade.highestPrice, 'BACKTEST_END');
    }
  }
  
  generateReport() {
    const trades = this.state.closedTrades;
    const wins = trades.filter(t => t.profitDollars > 0);
    const losses = trades.filter(t => t.profitDollars <= 0);
    
    const totalReturn = ((this.state.capital - this.config.initialCapital) / this.config.initialCapital) * 100;
    const winRate = (wins.length / trades.length) * 100;
    const avgWin = wins.reduce((sum, t) => sum + t.profitPercent, 0) / wins.length;
    const avgLoss = losses.reduce((sum, t) => sum + t.profitPercent, 0) / losses.length;
    const profitFactor = Math.abs(wins.reduce((sum, t) => sum + t.profitDollars, 0) / 
                                   losses.reduce((sum, t) => sum + t.profitDollars, 0));
    
    const maxDrawdown = this.calculateMaxDrawdown();
    
    return {
      initialCapital: this.config.initialCapital,
      finalCapital: this.state.capital,
      totalReturn: totalReturn,
      totalTrades: trades.length,
      winRate: winRate,
      avgWin: avgWin,
      avgLoss: avgLoss,
      profitFactor: profitFactor,
      maxDrawdown: maxDrawdown,
      trades: trades
    };
  }
  
  calculateMaxDrawdown() {
    let peak = this.config.initialCapital;
    let maxDD = 0;
    
    // Replay capital over time
    let runningCapital = this.config.initialCapital;
    
    for (const trade of this.state.closedTrades) {
      runningCapital += trade.profitDollars;
      
      if (runningCapital > peak) {
        peak = runningCapital;
      }
      
      const dd = (peak - runningCapital) / peak;
      if (dd > maxDD) {
        maxDD = dd;
      }
    }
    
    return maxDD * 100;
  }
  
  calculateBullets(capital) {
    // Your dynamic bullet formula
    const MIN_BULLETS = 5;
    const MAX_BULLETS = 20;
    const EXCHANGE_MIN = 11.50;
    const TARGET_PERCENT = 0.08;
    
    let idealSize = capital * TARGET_PERCENT;
    if (idealSize < EXCHANGE_MIN) idealSize = EXCHANGE_MIN;
    
    let count = Math.floor(capital / idealSize);
    count = Math.max(MIN_BULLETS, Math.min(MAX_BULLETS, count));
    
    const actualSize = capital / count;
    const active = count - 1;
    
    return {
      total: count,
      active: active,
      bulletSize: actualSize
    };
  }
  
  calculatePortfolioHeat() {
    let totalRisk = 0;
    
    for (const trade of this.state.openTrades) {
      const riskDollars = (trade.entryPrice - trade.stopPrice) * trade.quantity;
      totalRisk += riskDollars;
    }
    
    return totalRisk;
  }
  
  logProgress() {
    console.log(`\n📊 Progress: ${this.state.currentDate.toISOString().split('T')[0]}`);
    console.log(`   Capital: $${this.state.capital.toFixed(2)}`);
    console.log(`   Open Trades: ${this.state.openTrades.length}`);
    console.log(`   Closed Trades: ${this.state.closedTrades.length}\n`);
  }
}

export default BacktestEngine;
```

---

## PHASE 3: TEST SUITE DESIGN

### Step 3.1: Multi-Period Testing

**File:** `src/tools/runBacktests.js`

```javascript
import BacktestEngine from './backtestEngine.js';

async function runMultiPeriodTests() {
  const testPeriods = [
    { name: '1 Week', start: '2024-12-25', end: '2025-01-01' },
    { name: '1 Month', start: '2024-12-01', end: '2025-01-01' },
    { name: '3 Months', start: '2024-10-01', end: '2025-01-01' },
    { name: '6 Months', start: '2024-07-01', end: '2025-01-01' },
    { name: '1 Year', start: '2024-01-01', end: '2025-01-01' },
    { name: '2 Years', start: '2023-01-01', end: '2025-01-01' },
    { name: '3 Years (Full)', start: '2022-01-01', end: '2025-01-01' }
  ];
  
  const results = [];
  
  for (const period of testPeriods) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`🧪 Testing: ${period.name}`);
    console.log(`${'='.repeat(60)}\n`);
    
    const engine = new BacktestEngine({
      initialCapital: 80,
      startDate: new Date(period.start),
      endDate: new Date(period.end),
      coins: ['BTC/USDT', 'ETH/USDT', 'BNB/USDT', 'SOL/USDT', 'XRP/USDT'],
      entryThreshold: 60
    });
    
    const result = await engine.run();
    results.push({ period: period.name, ...result });
    
    console.log(`\n✅ ${period.name} Complete:`);
    console.log(`   Return: ${result.totalReturn.toFixed(2)}%`);
    console.log(`   Win Rate: ${result.winRate.toFixed(1)}%`);
    console.log(`   Max DD: ${result.maxDrawdown.toFixed(2)}%\n`);
  }
  
  // Save results
  await fs.writeFile(
    './data/backtest_results.json',
    JSON.stringify(results, null, 2)
  );
  
  console.log('📊 All tests complete. Results saved to data/backtest_results.json');
}

runMultiPeriodTests().catch(console.error);
```

---

## PHASE 4: PERFORMANCE ANALYSIS

### Step 4.1: Advanced Metrics Calculator

```javascript
class PerformanceAnalyzer {
  analyze(trades, initialCapital) {
    return {
      basic: this.calculateBasicMetrics(trades, initialCapital),
      risk: this.calculateRiskMetrics(trades, initialCapital),
      timing: this.calculateTimingMetrics(trades),
      strategy: this.analyzeByStrategy(trades),
      coins: this.analyzeByCoins(trades)
    };
  }
  
  calculateBasicMetrics(trades, initialCapital) {
    const wins = trades.filter(t => t.profitDollars > 0);
    const losses = trades.filter(t => t.profitDollars <= 0);
    
    return {
      totalTrades: trades.length,
      winRate: (wins.length / trades.length) * 100,
      avgWin: wins.reduce((s, t) => s + t.profitPercent, 0) / wins.length,
      avgLoss: losses.reduce((s, t) => s + t.profitPercent, 0) / losses.length,
      profitFactor: Math.abs(
        wins.reduce((s, t) => s + t.profitDollars, 0) /
        losses.reduce((s, t) => s + t.profitDollars, 0)
      ),
      expectancy: (wins.length / trades.length * avgWin) + 
                  (losses.length / trades.length * avgLoss)
    };
  }
  
  calculateRiskMetrics(trades, initialCapital) {
    const returns = this.calculateReturns(trades, initialCapital);
    
    return {
      maxDrawdown: this.maxDrawdown(returns),
      sharpeRatio: this.sharpeRatio(returns),
      sortinoRatio: this.sortinoRatio(returns),
      calmarRatio: this.calmarRatio(returns)
    };
  }
  
  analyzeByStrategy(trades) {
    // Group by entry signals
    const byStrategy = {};
    
    for (const trade of trades) {
      const primarySignal = trade.signals[0] || 'Unknown';
      if (!byStrategy[primarySignal]) {
        byStrategy[primarySignal] = [];
      }
      byStrategy[primarySignal].push(trade);
    }
    
    // Calculate metrics per strategy
    return Object.entries(byStrategy).map(([strategy, trades]) => ({
      strategy,
      trades: trades.length,
      winRate: (trades.filter(t => t.profitDollars > 0).length / trades.length) * 100,
      avgProfit: trades.reduce((s, t) => s + t.profitPercent, 0) / trades.length
    }));
  }
}
```

---

## PHASE 5: PARAMETER OPTIMIZATION

### Step 5.1: Grid Search Optimizer

```javascript
class ParameterOptimizer {
  async optimize() {
    const parameterGrid = {
      entryThreshold: [55, 60, 65, 70],
      rsiOversold: [30, 35, 40],
      volumeMultiplier: [1.5, 1.8, 2.0, 2.5],
      stopLossMultiplier: [1.5, 2.0, 2.5], // ATR multiplier
    };
    
    const combinations = this.generateCombinations(parameterGrid);
    const results = [];
    
    for (const params of combinations) {
      const result = await this.runBacktestWithParams(params);
      results.push({ params, performance: result });
    }
    
    // Sort by Sharpe ratio
    results.sort((a, b) => b.performance.sharpeRatio - a.performance.sharpeRatio);
    
    return results[0]; // Best parameters
  }
}
```

---

## 📋 COMPLETE STEP-BY-STEP BREAKDOWN

### **Week 1: Data & Foundation**
- [ ] Day 1: Download 3 years historical data (Top 10 coins)
- [ ] Day 2: Validate data quality, fill gaps
- [ ] Day 3: Build basic backtest engine structure
- [ ] Day 4: Implement indicator calculations
- [ ] Day 5: Test engine with 1-week period

### **Week 2: Full Simulation**
- [ ] Day 6-7: Implement all 12 safety gates in backtest
- [ ] Day 8-9: Implement 4-tier exit system
- [ ] Day 10-11: Run multi-period tests (1 week → 3 years)
- [ ] Day 12: Generate performance reports

### **Week 3: Optimization**
- [ ] Day 13-14: Analyze strategy performance (which signals work best?)
- [ ] Day 15-16: Run parameter optimization (grid search)
- [ ] Day 17: Identify weak periods (bear markets, high volatility)
- [ ] Day 18: Test capital scaling ($80 → $500 → $2000)

### **Week 4: Refinement**
- [ ] Day 19-20: Implement improvements based on results
- [ ] Day 21: Re-run full backtest with optimized parameters
- [ ] Day 22: Final validation & report generation
- [ ] Day 23: Decision: GO LIVE or ITERATE

---

## 🎯 SUCCESS CRITERIA

**Minimum Requirements to Proceed to Live Trading:**
```
✅ Win Rate: >55%
✅ Profit Factor: >1.5
✅ Max Drawdown: <20%
✅ Total Trades: >100
✅ Positive in 80%+ of test periods
✅ Consistent across all coins
```

---

**Next Step:** Which phase should we implement first? I recommend **Phase 1** (data download) immediately so we can start validation.