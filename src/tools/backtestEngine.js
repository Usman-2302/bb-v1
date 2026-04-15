/**
 * @fileoverview BulletBrain Backtest Engine
 * Replays historical candles through the scoring/risk/exit pipeline.
 * 
 * Reuses existing strategies (Bollinger, Volume, RSI, Support) and
 * indicator functions (RSI, EMA, Bollinger, ATR, VWAP).
 * 
 * Usage: import and call from runBacktests.js
 */

import fs from 'fs/promises';
import { calculateRSI, calculateEMA, calculateATR, calculateBollinger, calculateVWAP } from '../utils/indicators.js';

// --- Strategies (inline scoring to avoid import side-effects) ---

/**
 * Score a coin opportunity using the same 4-strategy logic.
 * Returns { total, breakdown, signals }
 */
function scoreOpportunity(coin, config) {
    let totalScore = 0;
    const breakdown = {};
    const allSignals = [];

    // ─── Strategy 1: Bollinger Mean Reversion (max 25) ───
    {
        let score = 0;
        const signals = [];
        const bb = coin.indicators.bollinger;
        if (bb) {
            const bbp = bb.percentB;
            if (bbp < 5) { score += 10; signals.push(`Extreme oversold (BBP: ${bbp.toFixed(1)}%)`); }
            else if (bbp < 15) { score += 7; signals.push(`Deep oversold (BBP: ${bbp.toFixed(1)}%)`); }
            else if (bbp < 25) { score += 4; signals.push(`Oversold (BBP: ${bbp.toFixed(1)}%)`); }

            if (bb.bandwidth < 12) { score += 5; signals.push(`Tight squeeze (${bb.bandwidth.toFixed(1)}%)`); }
            else if (bb.bandwidth < 18) { score += 3; signals.push(`Moderate squeeze`); }

            const rsi = coin.indicators.rsi4h;
            if (rsi > 25 && rsi < 35) { score += 5; signals.push('RSI confirms oversold (25-35)'); }
            else if (rsi < 40) { score += 3; signals.push('RSI mildly oversold (<40)'); }

            const volRatio = coin.volume24h / (coin.volumeAvg30d || 1);
            if (volRatio > 1.8) { score += 5; signals.push(`High volume spike (${volRatio.toFixed(2)}x)`); }
            else if (volRatio > 1.3) { score += 3; signals.push(`Elevated volume`); }
        }
        breakdown.bollinger = Math.min(score, 25);
        totalScore += breakdown.bollinger;
        allSignals.push(...signals);
    }

    // ─── Strategy 2: Volume Weighted Momentum (max 20) ───
    {
        let score = 0;
        const signals = [];
        const volAvg30d = coin.volumeAvg30d || 1;
        const volRatio = coin.volume24h / volAvg30d;

        if (volRatio > 2.5) { score += 8; signals.push(`Massive accumulation (${volRatio.toFixed(1)}x)`); }
        else if (volRatio > 2.0) { score += 6; signals.push(`Strong accumulation`); }
        else if (volRatio > 1.5) { score += 4; signals.push(`High volume`); }

        const vwap = coin.indicators.vwap;
        if (vwap) {
            const vwapDiff = ((coin.price - vwap) / vwap) * 100;
            if (vwapDiff > -2 && vwapDiff < 1) { score += 5; signals.push('Price near VWAP'); }
            else if (vwapDiff < -2 && vwapDiff > -5) { score += 3; signals.push('VWAP recovery zone'); }
        }

        if (coin.volumeAvg7d > volAvg30d * 1.3) { score += 4; signals.push('Growing interest (7d > 30d vol)'); }

        if (coin.priceChange24h < -3 && volRatio < 0.9) { score += 3; signals.push('Healthy pullback on low vol'); }

        breakdown.volume = Math.min(score, 20);
        totalScore += breakdown.volume;
        allSignals.push(...signals);
    }

    // ─── Strategy 3: RSI Divergence (max 30) ───
    {
        let score = 0;
        const signals = [];
        const rsiDaily = coin.indicators.rsiDaily;
        const rsi4h = coin.indicators.rsi4h;
        const rsi1h = coin.indicators.rsi1h || rsi4h; // fallback

        if (rsiDaily < 35 && rsi4h > 35 && rsi4h < 50) {
            score += 8; signals.push('Daily oversold + 4H recovering');
        }
        if (rsi1h < 35 && rsi4h < 40 && rsiDaily < 45) {
            score += 6; signals.push('Multi-TF oversold alignment');
        }

        breakdown.rsi = Math.min(score, 30);
        totalScore += breakdown.rsi;
        allSignals.push(...signals);
    }

    // ─── Strategy 4: Support & Resistance (max 15) ───
    {
        let score = 0;
        const signals = [];
        const price = coin.price;
        const candles = coin.candlesDaily;

        if (candles && candles.length >= 7) {
            const yLow = candles[candles.length - 2]?.[3];
            if (yLow) {
                const dist = Math.abs((price - yLow) / yLow) * 100;
                if (dist < 0.8) { score += 6; signals.push(`At yesterday low $${yLow.toFixed(2)}`); }
                else if (dist < 1.8) { score += 4; signals.push(`Near yesterday low`); }
            }

            let weeklyLow = Infinity;
            for (let i = 1; i <= 7; i++) {
                const c = candles[candles.length - i];
                if (c && c[3] < weeklyLow) weeklyLow = c[3];
            }
            if (weeklyLow !== Infinity) {
                const dist = Math.abs((price - weeklyLow) / weeklyLow) * 100;
                if (dist < 1.0) { score += 6; signals.push(`At 7-day low`); }
            }
        }

        breakdown.support = Math.min(score, 15);
        totalScore += breakdown.support;
        allSignals.push(...signals);
    }

    // ─── Sentiment (mock: neutral in backtest) ───
    breakdown.sentiment = 0;

    // ─── Confluence Bonuses (max 10) ───
    {
        let points = 0;
        const reasons = [];
        const highVolume = breakdown.volume >= 10;
        const atSupport = breakdown.support >= 4;
        const oversold = breakdown.bollinger >= 7;

        if (oversold && atSupport) { points += 4; reasons.push('Confluence: Oversold at Support'); }
        if (oversold && highVolume) { points += 6; reasons.push('Confluence: Oversold + Volume'); }

        breakdown.confluence = Math.min(points, 10);
        totalScore += breakdown.confluence;
        allSignals.push(...reasons);
    }

    // ─── Regime Detection & Adjustments (Backtest 2.0) ───
    let regime = 'ranging';
    const ema200 = coin.indicators?.ema200;
    const rsi = coin.indicators?.rsi4h || 50;
    if (ema200) {
        if (coin.price > ema200 * 1.02 && rsi > 40) regime = 'bull';
        else if (coin.price < ema200 * 0.98 && rsi < 30) regime = 'bear';
    }

    let regimePoints = 0;
    const bb = coin.indicators?.bollinger;
    const isExtremeMeanReversion = rsi < 25 && bb && bb.percentB < 5;

    if (ema200 && coin.price < ema200) {
        if (isExtremeMeanReversion) {
            const confluenceBonus = config?.confluenceBonus || 15;
            regimePoints += confluenceBonus;
            allSignals.push(`🔥 Confluence Override: Deep Oversold Mean-Reversion (+${confluenceBonus})`);
        } else {
            if (regime === 'bull') { regimePoints -= 10; allSignals.push('⚠️ Below EMA200 (Bull Penalty)'); }
            else if (regime === 'bear') { regimePoints -= 15; allSignals.push('⚠️ Below EMA200 (Bear Penalty)'); }
            else { regimePoints -= 5; allSignals.push('⚠️ Below EMA200 (Ranging Penalty)'); }
        }
    }

    totalScore = Math.max(0, Math.min(100, totalScore + regimePoints));
    breakdown.regimeAdjustment = regimePoints;



    let threshold = 45;
    if (regime === 'bull') threshold = config?.bullThreshold || 30; // Updated to optimized 30
    else if (regime === 'bear') threshold = 55;

    return {
        total: totalScore,
        breakdown,
        signals: allSignals,
        regime,
        threshold
    };
}

// ─────────────────────────────────────
// BACKTEST ENGINE
// ─────────────────────────────────────

class BacktestEngine {
    constructor(config) {
        this.config = {
            initialCapital: config.initialCapital || 80,
            ...config,
            startDate: new Date(config.startDate),
            endDate: new Date(config.endDate)
        };

        this.state = {
            capital: this.config.initialCapital,
            peakCapital: this.config.initialCapital,
            openTrades: [],
            closedTrades: [],
            equityCurve: [],
            currentDate: null,
            dailyLoss: 0,
            dailyLossDate: null
        };

        // Cooldown: prevent buying same coin within 24h
        this.cooldowns = new Map();
    }

    // ─── Data Loading ───

    async loadData(symbol, timeframe) {
        const filename = `./data/historical/${symbol.replace('/', '_')}_${timeframe}.json`;
        try {
            const raw = await fs.readFile(filename, 'utf-8');
            const data = JSON.parse(raw);
            return data.filter(c => {
                const t = c[0];
                return t >= this.config.startDate.getTime() && t <= this.config.endDate.getTime();
            });
        } catch {
            console.error(`  ❌ Missing data file: ${filename}`);
            return [];
        }
    }

    // ─── Main Run Loop ───

    async run() {
        console.log(`\n🚀 Backtest: $${this.config.initialCapital} | ${this.config.startDate.toISOString().split('T')[0]} → ${this.config.endDate.toISOString().split('T')[0]}`);

        // Load 4h and 1d data for each coin
        const data4h = new Map();
        const data1d = new Map();

        for (const coin of this.config.coins) {
            const candles4h = await this.loadData(coin, '4h');
            const candles1d = await this.loadData(coin, '1d');
            if (candles4h.length > 0) data4h.set(coin, candles4h);
            if (candles1d.length > 0) data1d.set(coin, candles1d);

            if (this.config.use15mExits) {
                const candles15m = await this.loadData(coin, '15m');
                if (candles15m.length > 0) this.data15m = this.data15m || new Map();
                if (candles15m.length > 0) this.data15m.set(coin, candles15m);
            }
        }

        if (data4h.size === 0) {
            console.error('  ❌ No data loaded. Run dataDownloader.js first.');
            return null;
        }

        // Build unified timeline from 4h candles
        const allTimestamps = new Set();
        for (const candles of data4h.values()) {
            candles.forEach(c => allTimestamps.add(c[0]));
        }
        const timeline = Array.from(allTimestamps).sort((a, b) => a - b);

        console.log(`   ${data4h.size} coins | ${timeline.length} candles in timeline`);

        // Main loop
        let logCounter = 0;
        for (let i = 0; i < timeline.length; i++) {
            const ts = timeline[i];
            this.state.currentDate = new Date(ts);

            // Reset daily loss tracker at day change
            const dateStr = this.state.currentDate.toISOString().split('T')[0];
            if (dateStr !== this.state.dailyLossDate) {
                this.state.dailyLoss = 0;
                this.state.dailyLossDate = dateStr;
            }

            // Get current prices for all coins
            const currentPrices = {};
            for (const [symbol, candles] of data4h.entries()) {
                // Find candle at or before this timestamp
                const idx = this.findCandleIndex(candles, ts);
                if (idx >= 0) currentPrices[symbol] = candles[idx][4]; // close
            }

            // 1. Check exits first
            if (this.config.use15mExits && this.data15m && i > 0) {
                const prevTs = timeline[i - 1]; // Previous 4h candle timestamp
                // Simulate the 4 hours between prevTs and ts using 15m candles
                for (let t = prevTs + 900000; t <= ts; t += 900000) { // 15m steps
                    this.state.currentDate = new Date(t); // Temp set date for time exits

                    const prices15m = Object.keys(currentPrices).reduce((acc, symbol) => {
                        const c15m = this.data15m.get(symbol);
                        if (c15m) {
                            const idx15 = this.findCandleIndex(c15m, t);
                            if (idx15 >= 0) {
                                acc[symbol] = {
                                    open: c15m[idx15][1],
                                    high: c15m[idx15][2],
                                    low: c15m[idx15][3],
                                    close: c15m[idx15][4]
                                };
                            }
                        }
                        return acc;
                    }, {});
                    this.checkExits15m(prices15m);
                }
                this.state.currentDate = new Date(ts); // Restore 4h date
            } else {
                this.checkExits(currentPrices); // Standard 4h exits
            }

            // 2. Scan for entries
            for (const [symbol, candles] of data4h.entries()) {
                const idx = this.findCandleIndex(candles, ts);
                if (idx < 0) continue;

                // Need at least 200 candles for EMA200
                const historicalCandles = candles.slice(0, idx + 1);
                if (historicalCandles.length < 200) continue;

                // Get daily candles up to this date
                const dailyCandles = data1d.has(symbol)
                    ? data1d.get(symbol).filter(c => c[0] <= ts)
                    : [];

                // Calculate indicators
                const indicators = this.calculateIndicators(historicalCandles, dailyCandles);
                const currentPrice = candles[idx][4];
                const currentCandle = candles[idx];

                // Build coin object (same shape as live system)
                const coin = this.buildCoinObject(symbol, currentPrice, currentCandle, indicators, historicalCandles, dailyCandles);

                // Score
                const scoreResult = scoreOpportunity(coin, this.config);

                if (scoreResult.total > 50) {
                    console.log(`  🎯 ${symbol} Score: ${scoreResult.total}`, scoreResult.breakdown);
                }

                // Gates
                if (!this.checkGates(symbol, currentPrice, indicators, scoreResult)) continue;

                // Dynamic Entry threshold check (from Regime Detect)
                if (scoreResult.total >= scoreResult.threshold) {
                    // console.log(`  ✅ BUY ${symbol} @ $${currentPrice} (Score: ${scoreResult.total} / Req: ${scoreResult.threshold} [${scoreResult.regime || 'static'}])`);
                    this.executeTrade(symbol, currentPrice, indicators, ts, scoreResult);
                }
            }

            // Record equity
            if (i % 6 === 0) { // Every ~24h for 4h candles
                const totalEquity = this.calculateTotalEquity(currentPrices);
                this.state.equityCurve.push({ date: dateStr, equity: totalEquity });
            }

            // Progress logging
            logCounter++;
            if (logCounter % 500 === 0) {
                const totalEquity = this.calculateTotalEquity(currentPrices);
                process.stdout.write(`\r   📊 ${dateStr} | Equity: $${totalEquity.toFixed(2)} | Open: ${this.state.openTrades.length} | Closed: ${this.state.closedTrades.length}`);
            }
        }

        // Close remaining positions at last known prices
        const lastPrices = {};
        for (const [symbol, candles] of data4h.entries()) {
            if (candles.length > 0) lastPrices[symbol] = candles[candles.length - 1][4];
        }
        this.closeAllPositions(lastPrices);

        console.log(); // newline after progress
        return this.generateReport();
    }

    // ─── Helpers ───

    findCandleIndex(candles, timestamp) {
        // Binary search for exact match
        for (let i = candles.length - 1; i >= 0; i--) {
            if (candles[i][0] === timestamp) return i;
            if (candles[i][0] < timestamp) return i; // closest before
        }
        return -1;
    }

    calculateIndicators(candles4h, candles1d) {
        const closes4h = candles4h.map(c => c[4]);
        const closes1d = candles1d.map(c => c[4]);

        // RSI on multiple timeframes
        const rsi4h = calculateRSI(closes4h, 14);
        const rsiDaily = candles1d.length > 15 ? calculateRSI(closes1d, 14) : 50;

        // EMA
        const ema200Arr = calculateEMA(closes4h, 200);
        const ema200 = ema200Arr.length > 0 ? ema200Arr[ema200Arr.length - 1] : 0;
        const ema50Arr = calculateEMA(closes4h, 50);
        const ema50 = ema50Arr.length > 0 ? ema50Arr[ema50Arr.length - 1] : 0;

        // ATR
        const atr = calculateATR(candles4h, 14);

        // Bollinger
        const bollinger = calculateBollinger(closes4h, 20, 2);

        // VWAP
        const vwap = calculateVWAP(candles4h, 24);

        return { rsi4h, rsiDaily, rsi1h: rsi4h, ema200, ema50, atr, bollinger, vwap };
    }

    buildCoinObject(symbol, price, currentCandle, indicators, candles4h, candles1d) {
        // Calculate volume metrics from historical data
        const recentCandles = candles4h.slice(-6); // Last 6 = ~24h
        const volume24h = recentCandles.reduce((s, c) => s + c[5], 0);

        const candles30d = candles4h.slice(-180); // 30 days * 6 candles/day
        const volumeAvg30d = candles30d.reduce((s, c) => s + c[5], 0) / (candles30d.length / 6);

        const candles7d = candles4h.slice(-42); // 7 days
        const volumeAvg7d = candles7d.reduce((s, c) => s + c[5], 0) / (candles7d.length / 6);

        // Price change 24h
        const price24hAgo = candles4h.length >= 7 ? candles4h[candles4h.length - 7][4] : price;
        const priceChange24h = ((price - price24hAgo) / price24hAgo) * 100;

        return {
            symbol,
            price,
            volume24h,
            volumeAvg30d,
            volumeAvg7d,
            priceChange24h,
            candlesDaily: candles1d.slice(-30), // Last 30 daily candles
            indicators
        };
    }

    // ─── Safety Gates ───

    checkGates(symbol, price, indicators, scoreResult) {
        // Gate 1 (EMA200) has been moved to ScoringEngine as a Soft Gate / Regime Penalty

        // Bear Market Hard Filter: Block long trades in bear regimes unless it's an extreme mean-reversion setup
        if (scoreResult.regime === 'bear' && scoreResult.breakdown.regimeAdjustment < 0) {
            return false;
        }

        // Gate 4: Portfolio heat (max 8% of capital at risk)
        const portfolioHeat = this.calculatePortfolioHeat();
        if (portfolioHeat > this.state.capital * 0.08) return false;

        // Gate 5: Bullet availability
        const bullets = this.calculateBullets();
        if (this.state.openTrades.length >= bullets.active) return false;

        // Gate 6: No duplicate positions
        if (this.state.openTrades.some(t => t.symbol === symbol)) return false;

        // Gate 7: Cooldown (24h per symbol)
        const lastBuy = this.cooldowns.get(symbol);
        if (lastBuy && (this.state.currentDate.getTime() - lastBuy) < 24 * 60 * 60 * 1000) return false;

        // Gate 8: Daily loss limit (max 3% of capital per day)
        if (this.state.dailyLoss > this.state.capital * 0.03) return false;

        // Gate 9: Capital available
        if (this.state.capital < bullets.bulletSize) return false;

        return true;
    }

    // ─── Trade Execution ───

    executeTrade(symbol, price, indicators, timestamp, scoreResult) {
        const bullets = this.calculateBullets();
        const bulletSize = Math.min(bullets.bulletSize, this.state.capital);

        // Apply 0.05% slippage tax on entry
        const entryPrice = price * 1.0005;

        // ATR-based stop loss (calculate from original price)
        const atrStop = price - (this.config.stopMultiplier * indicators.atr);
        const stopPercent = ((price - atrStop) / price) * 100;

        // Remove the 8% maximum cap to allow the grid search (e.g. 3.5x ATR) to actually function.
        // We still enforce a 2% *minimum* so we don't get chopped to death instantly.
        const boundedStop = Math.max(2, stopPercent);
        const finalStopPrice = price * (1 - boundedStop / 100);

        const trade = {
            id: this.state.closedTrades.length + this.state.openTrades.length + 1,
            symbol,
            entryPrice,
            entryTime: timestamp,
            quantity: bulletSize / entryPrice,
            bulletSize,
            stopPrice: finalStopPrice,
            highestPrice: price,
            trailingActive: false,
            score: scoreResult.total,
            signals: scoreResult.signals,
            breakdown: scoreResult.breakdown,
            status: 'OPEN'
        };

        this.state.openTrades.push(trade);
        this.state.capital -= bulletSize;
        this.cooldowns.set(symbol, timestamp);
    }

    // ─── Exit Logic ───

    checkExits15m(prices15m) {
        const toClose = [];

        for (const trade of this.state.openTrades) {
            const p = prices15m[trade.symbol];
            if (!p) continue; // no data

            // Intra-candle high/low processing
            // Did it hit stop loss during this 15m candle?
            if (p.low <= trade.stopPrice) {
                // If it opened below stop, exit at open. Otherwise, exit at stop.
                const exitP = p.open < trade.stopPrice ? p.open : trade.stopPrice;
                toClose.push({ trade, price: exitP, reason: 'STOP_LOSS' });
                continue;
            }

            // If it didn't hit stop loss, did it hit trailing stop?
            if (trade.trailingActive) {
                let trailPercent = trade.profitPercent > 10 ? 3.0 : (trade.profitPercent > 5 ? 2.0 : 1.5);
                const trailStop = trade.highestPrice * (1 - trailPercent / 100);

                if (p.low <= trailStop) {
                    const exitP = p.open < trailStop ? p.open : trailStop;
                    toClose.push({ trade, price: exitP, reason: 'TRAILING_STOP_15M' });
                    continue;
                }
            }

            // Update highest price for NEXT candle's trailing stop evaluation
            // We use CLOSE here to avoid wick-based lookahead bias trailing activation
            if (p.close > trade.highestPrice) {
                trade.highestPrice = p.close;
            }

            const currentProfitPercent = ((p.close - trade.entryPrice) / trade.entryPrice) * 100;
            trade.profitPercent = currentProfitPercent; // Store for trailing percent calculation

            const trailingActivation = this.config.trailingActivation || 4.5;

            if (currentProfitPercent >= trailingActivation) {
                trade.trailingActive = true;
            }

            // Time exits
            const holdingHours = (this.state.currentDate.getTime() - trade.entryTime) / 3600000;
            if (holdingHours > 48 && currentProfitPercent >= 0.2 && currentProfitPercent < trailingActivation) {
                toClose.push({ trade, price: p.close, reason: 'TIME_EXIT_15M' });
                continue;
            }
        }

        for (const { trade, price, reason } of toClose) {
            this.exitTrade(trade, price, reason);
        }
    }

    checkExits(currentPrices) {
        const toClose = [];

        for (const trade of this.state.openTrades) {
            const currentPrice = currentPrices[trade.symbol];
            if (!currentPrice) continue;

            const profitPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;

            // Update highest price
            if (currentPrice > trade.highestPrice) {
                trade.highestPrice = currentPrice;
            }

            // Tier 3: Hard stop loss
            if (currentPrice <= trade.stopPrice) {
                toClose.push({ trade, price: currentPrice, reason: 'STOP_LOSS' });
                continue;
            }

            // Tier 2: Trailing stop (activates at dynamic profit)
            const trailingActivation = this.config.trailingActivation || 4.5; // Updated to optimized 4.5%
            if (profitPercent >= trailingActivation) {
                trade.trailingActive = true;
            }

            if (trade.trailingActive) {
                // Dynamic trailing %
                let trailPercent;
                if (profitPercent > 10) trailPercent = 3.0;
                else if (profitPercent > 5) trailPercent = 2.0;
                else trailPercent = 1.5;

                const trailStop = trade.highestPrice * (1 - trailPercent / 100);

                if (currentPrice <= trailStop) {
                    toClose.push({ trade, price: currentPrice, reason: 'TRAILING_STOP' });
                    continue;
                }
            }

            // Time-based exit: Close after 48 hours if >= 0% but < trailing activation limit (Opportunity Cost)
            const holdingHours = (this.state.currentDate.getTime() - trade.entryTime) / (1000 * 60 * 60);
            if (holdingHours > 48 && profitPercent >= 0.2 && profitPercent < trailingActivation) { // 48h limit + fee buffer
                toClose.push({ trade, price: currentPrice, reason: 'TIME_EXIT' });
                continue;
            }
        }

        for (const { trade, price, reason } of toClose) {
            this.exitTrade(trade, price, reason);
        }
    }

    exitTrade(trade, currentPrice, reason) {
        // Apply 0.05% slippage tax on exit
        const exitPrice = currentPrice * 0.9995;

        const grossProfit = (exitPrice - trade.entryPrice) * trade.quantity;

        // Fees: 0.1% maker + 0.1% taker
        const entryFee = trade.entryPrice * trade.quantity * 0.001;
        const exitFee = exitPrice * trade.quantity * 0.001;
        const totalFees = entryFee + exitFee;
        const netProfit = grossProfit - totalFees;

        const profitPercent = ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
        const holdingHours = (this.state.currentDate.getTime() - trade.entryTime) / (1000 * 60 * 60);

        trade.exitPrice = exitPrice;
        trade.exitTime = this.state.currentDate.getTime();
        trade.exitReason = reason;
        trade.profitDollars = netProfit;
        trade.profitPercent = profitPercent;
        trade.fees = totalFees;
        trade.holdingHours = holdingHours;
        trade.status = 'CLOSED';

        // Return capital + profit
        this.state.capital += (exitPrice * trade.quantity) - exitFee;

        // Track daily loss
        if (netProfit < 0) {
            this.state.dailyLoss += Math.abs(netProfit);
        }

        // Update peak
        if (this.state.capital > this.state.peakCapital) {
            this.state.peakCapital = this.state.capital;
        }

        // Move to closed
        this.state.closedTrades.push(trade);
        this.state.openTrades = this.state.openTrades.filter(t => t.id !== trade.id);
    }

    closeAllPositions(lastPrices) {
        for (const trade of [...this.state.openTrades]) {
            const price = lastPrices[trade.symbol] || trade.entryPrice;
            this.exitTrade(trade, price, 'BACKTEST_END');
        }
    }

    // ─── Portfolio Calculations ───

    calculateBullets() {
        const capital = this.state.capital;
        const EXCHANGE_MIN = 11.50;
        const TARGET_PERCENT = 0.08;

        let idealSize = capital * TARGET_PERCENT;
        if (idealSize < EXCHANGE_MIN) idealSize = EXCHANGE_MIN;

        let count = Math.floor(capital / idealSize);
        count = Math.max(5, Math.min(20, count));

        const actualSize = capital / count;
        return { total: count, active: count - 1, bulletSize: actualSize };
    }

    calculatePortfolioHeat() {
        let totalRisk = 0;
        for (const trade of this.state.openTrades) {
            totalRisk += (trade.entryPrice - trade.stopPrice) * trade.quantity;
        }
        return totalRisk;
    }

    calculateTotalEquity(currentPrices) {
        let equity = this.state.capital;
        for (const trade of this.state.openTrades) {
            const price = currentPrices[trade.symbol] || trade.entryPrice;
            equity += price * trade.quantity;
        }
        return equity;
    }

    // ─── Report Generation ───

    generateReport() {
        const trades = this.state.closedTrades;
        if (trades.length === 0) {
            return {
                initialCapital: this.config.initialCapital,
                finalCapital: this.state.capital,
                totalReturn: 0,
                totalTrades: 0,
                winRate: 0,
                avgWin: 0,
                avgLoss: 0,
                profitFactor: 0,
                maxDrawdown: 0,
                trades: []
            };
        }

        const wins = trades.filter(t => t.profitDollars > 0);
        const losses = trades.filter(t => t.profitDollars <= 0);

        const totalReturn = ((this.state.capital - this.config.initialCapital) / this.config.initialCapital) * 100;
        const winRate = (wins.length / trades.length) * 100;
        const avgWin = wins.length > 0 ? wins.reduce((s, t) => s + t.profitPercent, 0) / wins.length : 0;
        const avgLoss = losses.length > 0 ? losses.reduce((s, t) => s + t.profitPercent, 0) / losses.length : 0;
        const totalWinDollars = wins.reduce((s, t) => s + t.profitDollars, 0);
        const totalLossDollars = Math.abs(losses.reduce((s, t) => s + t.profitDollars, 0));
        const profitFactor = totalLossDollars > 0 ? totalWinDollars / totalLossDollars : totalWinDollars > 0 ? Infinity : 0;
        const totalFees = trades.reduce((s, t) => s + (t.fees || 0), 0);
        const avgHolding = trades.reduce((s, t) => s + (t.holdingHours || 0), 0) / trades.length;

        // Max drawdown
        const maxDrawdown = this.calculateMaxDrawdown();

        // Per-coin breakdown
        const coinBreakdown = {};
        for (const t of trades) {
            if (!coinBreakdown[t.symbol]) coinBreakdown[t.symbol] = { trades: 0, wins: 0, pnl: 0 };
            coinBreakdown[t.symbol].trades++;
            if (t.profitDollars > 0) coinBreakdown[t.symbol].wins++;
            coinBreakdown[t.symbol].pnl += t.profitDollars;
        }

        // Per-exit-reason breakdown
        const exitReasons = {};
        for (const t of trades) {
            const r = t.exitReason;
            if (!exitReasons[r]) exitReasons[r] = { count: 0, pnl: 0 };
            exitReasons[r].count++;
            exitReasons[r].pnl += t.profitDollars;
        }

        return {
            initialCapital: this.config.initialCapital,
            finalCapital: +this.state.capital.toFixed(2),
            totalReturn: +totalReturn.toFixed(2),
            totalTrades: trades.length,
            winRate: +winRate.toFixed(1),
            wins: wins.length,
            losses: losses.length,
            avgWin: +avgWin.toFixed(2),
            avgLoss: +avgLoss.toFixed(2),
            profitFactor: profitFactor === Infinity ? 999 : +profitFactor.toFixed(2),
            maxDrawdown: +maxDrawdown.toFixed(2),
            totalFees: +totalFees.toFixed(2),
            avgHoldingHours: +avgHolding.toFixed(1),
            coinBreakdown,
            exitReasons,
            equityCurve: this.state.equityCurve,
            trades
        };
    }

    calculateMaxDrawdown() {
        let peak = this.config.initialCapital;
        let maxDD = 0;
        let running = this.config.initialCapital;

        for (const trade of this.state.closedTrades) {
            running += trade.profitDollars;
            if (running > peak) peak = running;
            const dd = (peak - running) / peak;
            if (dd > maxDD) maxDD = dd;
        }

        return maxDD * 100;
    }
}

export default BacktestEngine;
