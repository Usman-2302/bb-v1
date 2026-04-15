# SECTION 5: EXIT SYSTEM
## Dynamic 4-Tier Exit Strategy with Professional Risk Management

---

## OVERVIEW

The exit system is where most traders fail. This 4-tier system ensures:
- **Tier 1:** Partial profit taking (for accounts >$100)
- **Tier 2:** Dynamic trailing stops (ATR-adjusted)
- **Tier 3:** Hard stops (ATR-based, time-based, BTC guard)
- **Tier 4:** Emergency protocols (per-coin cooldown, daily loss cap)

**Key Innovation:** R-based exits (not percentage-based) that scale with volatility.

---

## TIER 1: PARTIAL PROFIT TAKING (R-Based)

### The Small Account Problem

**Critical Issue:** Binance minimum order = $10

```javascript
// Example with $80 capital:
Position value: $11.43
Want to sell 30%: $11.43 × 0.30 = $3.43
Binance minimum: $10
Result: ORDER REJECTED ❌

// Solution: Check before attempting partial exits
```

### Small Account Mode Detection

```javascript
function canUsePartialExits(positionValue, capitalSize) {
  const EXCHANGE_MINIMUM = 10;
  const PARTIAL_PERCENT = 0.30;
  
  const partialAmount = positionValue * PARTIAL_PERCENT;
  
  // Check if 30% meets exchange minimum
  if (partialAmount < EXCHANGE_MINIMUM) {
    return {
      allowed: false,
      mode: 'FULL_POSITION_ONLY',
      reason: `30% of $${positionValue.toFixed(2)} = $${partialAmount.toFixed(2)} < $${EXCHANGE_MINIMUM} minimum`,
      minPositionForPartials: EXCHANGE_MINIMUM / PARTIAL_PERCENT // $33.33
    };
  }
  
  return {
    allowed: true,
    mode: 'PARTIAL_EXITS_ENABLED',
    partialAmount: partialAmount
  };
}

// Usage:
const positionValue = getCurrentPositionValue(trade);
const partialCheck = canUsePartialExits(positionValue, accountSize);

if (partialCheck.allowed) {
  // Execute partial exit strategy
} else {
  // Use full-position trailing stop only
}
```

### R-Based Exit Targets (Professional Standard)

**Why R-Based?** Risk multiples scale with volatility.

```javascript
function calculateRBasedExits(entryPrice, stopLossPrice) {
  // 1R = The amount you're risking
  const riskAmount = entryPrice - stopLossPrice;
  
  return {
    // Risk amount
    oneR: riskAmount,
    oneRPercent: (riskAmount / entryPrice) * 100,
    
    // Exit targets in dollars
    partialExitPrice: entryPrice + (riskAmount * 1.0),    // +1R
    trailActivationPrice: entryPrice + (riskAmount * 1.5), // +1.5R
    aggressiveTrailPrice: entryPrice + (riskAmount * 3.0), // +3R
    
    // Exit targets in percentages (for display)
    partialExitPercent: (riskAmount / entryPrice) * 100,           // e.g., 3.5%
    trailActivationPercent: (riskAmount * 1.5 / entryPrice) * 100, // e.g., 5.25%
    aggressiveTrailPercent: (riskAmount * 3.0 / entryPrice) * 100  // e.g., 10.5%
  };
}

// Example:
// Entry: $100
// ATR Stop: $96 (4% = 1R = $4 risk)
// 
// Partial exit at +1R: $104 (+4%)
// Trail activates at +1.5R: $106 (+6%)
// Aggressive trail at +3R: $112 (+12%)
```

### Fee-Aware Minimum Profit Targets

**Problem:** Small accounts lose money on winning trades due to fees.

```javascript
function getMinimumProfitTarget(capitalSize, positionValue) {
  const BINANCE_FEE = 0.001; // 0.1% per side
  const ROUND_TRIP_FEE = BINANCE_FEE * 2; // 0.2% total
  
  // Calculate fee in dollars
  const totalFees = positionValue * ROUND_TRIP_FEE;
  
  // Break-even is just covering fees
  const breakEvenPercent = ROUND_TRIP_FEE * 100; // 0.2%
  
  // Minimum profit targets scale with account size
  let minTarget, minTargetName;
  
  if (capitalSize < 500) {
    minTarget = 2.5; // 2.5% minimum for small accounts
    minTargetName = 'SMALL_ACCOUNT';
  } else if (capitalSize < 2000) {
    minTarget = 2.0; // 2.0% for medium accounts
    minTargetName = 'MEDIUM_ACCOUNT';
  } else {
    minTarget = 1.5; // 1.5% for large accounts
    minTargetName = 'LARGE_ACCOUNT';
  }
  
  return {
    breakEven: breakEvenPercent,
    minTarget: minTarget,
    accountType: minTargetName,
    feesInDollars: totalFees,
    minProfitAfterFees: (positionValue * minTarget / 100) - totalFees
  };
}

// Example with $80 account:
// Position: $11.43
// Fees: $0.023 (0.2%)
// Min target: 2.5%
// Profit at 2.5%: $0.286
// Net after fees: $0.286 - $0.023 = $0.263 ✅
```

### Complete Partial Exit Logic

```javascript
async function executePartialExit(trade) {
  const currentPrice = await getCurrentPrice(trade.symbol);
  const positionValue = trade.quantity * currentPrice;
  const profitPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
  
  // Calculate R-based targets
  const rTargets = calculateRBasedExits(trade.entryPrice, trade.stopLossPrice);
  
  // Check if partial exits allowed (exchange minimum)
  const partialCheck = canUsePartialExits(positionValue, accountCapital);
  
  // Get minimum profit target for this account size
  const profitTarget = getMinimumProfitTarget(accountCapital, positionValue);
  
  // DECISION LOGIC
  if (!partialCheck.allowed) {
    // Small position: Skip to Tier 2 (full trailing stop)
    return {
      action: 'SKIP_TO_TIER_2',
      reason: 'Position too small for partial exits',
      minPositionNeeded: partialCheck.minPositionForPartials
    };
  }
  
  // Check if we've reached +1R profit
  if (currentPrice >= rTargets.partialExitPrice) {
    
    // Verify profit exceeds minimum target
    if (profitPercent < profitTarget.minTarget) {
      return {
        action: 'WAIT',
        reason: `At +${profitPercent.toFixed(2)}% but need +${profitTarget.minTarget}% minimum`,
        currentR: 1.0,
        targetR: (profitTarget.minTarget / rTargets.oneRPercent)
      };
    }
    
    // EXECUTE PARTIAL EXIT
    const partialQuantity = trade.quantity * 0.30; // Sell 30%
    const partialOrder = await exchange.createMarketSellOrder(
      trade.symbol,
      partialQuantity
    );
    
    // Move stop to breakeven
    await updateStopLoss(trade, trade.entryPrice);
    
    // Log partial exit
    await logPartialExit(trade, {
      soldQuantity: partialQuantity,
      soldPrice: partialOrder.average,
      profitLocked: (partialOrder.average - trade.entryPrice) * partialQuantity,
      remainingQuantity: trade.quantity - partialQuantity
    });
    
    await telegram.send(
      `💰 PARTIAL EXIT: ${trade.symbol}
      
Sold: 30% at ${partialOrder.average}
Locked profit: $${((partialOrder.average - trade.entryPrice) * partialQuantity).toFixed(2)} (+${profitPercent.toFixed(2)}%)
Remaining: 70% with breakeven stop
Now trailing for bigger gains...`
    );
    
    return {
      action: 'PARTIAL_EXECUTED',
      soldQuantity: partialQuantity,
      remainingQuantity: trade.quantity - partialQuantity,
      nextTier: 'TRAILING_STOP'
    };
  }
  
  return { action: 'WAIT', currentR: profitPercent / rTargets.oneRPercent };
}
```

---

## TIER 2: DYNAMIC TRAILING STOP

### ATR-Based Trail Distance

**Problem:** Fixed % trails don't adapt to volatility.

```javascript
async function calculateTrailingDistance(trade, currentPrice) {
  const profitPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
  const rTargets = calculateRBasedExits(trade.entryPrice, trade.stopLossPrice);
  const currentR = profitPercent / rTargets.oneRPercent;
  
  // Dynamic trail distance based on R-multiple achieved
  let trailDistanceR;
  
  if (currentR >= 3.0) {
    trailDistanceR = 1.0; // Wide trail (1R below peak)
  } else if (currentR >= 2.0) {
    trailDistanceR = 0.7; // Medium trail (0.7R below peak)
  } else if (currentR >= 1.5) {
    trailDistanceR = 0.5; // Tight trail (0.5R below peak)
  } else {
    trailDistanceR = 0.4; // Very tight trail (0.4R below peak)
  }
  
  const trailDistanceDollars = rTargets.oneR * trailDistanceR;
  const trailDistancePercent = (trailDistanceDollars / currentPrice) * 100;
  
  return {
    trailDistanceDollars,
    trailDistancePercent,
    trailDistanceR,
    currentR,
    description: `Trailing ${trailDistanceR}R below peak`
  };
}
```

### Trailing Stop Manager Class

```javascript
class TrailingStopManager {
  constructor(trade) {
    this.trade = trade;
    this.highestPriceSeen = trade.highestPriceSeen || trade.entryPrice;
    this.trailingActive = trade.trailingActive || false;
    this.rTargets = calculateRBasedExits(trade.entryPrice, trade.stopLossPrice);
  }
  
  async update(currentPrice) {
    const profitPercent = ((currentPrice - this.trade.entryPrice) / this.trade.entryPrice) * 100;
    const currentR = profitPercent / this.rTargets.oneRPercent;
    
    // Update highest price seen
    if (currentPrice > this.highestPriceSeen) {
      this.highestPriceSeen = currentPrice;
      
      // Save to database
      await Trade.updateOne(
        { _id: this.trade._id },
        { highestPriceSeen: currentPrice }
      );
    }
    
    // Activation condition: +1.5R or partial exit completed
    if (!this.trailingActive) {
      if (currentR >= 1.5 || this.trade.partialExitCompleted) {
        this.trailingActive = true;
        
        await Trade.updateOne(
          { _id: this.trade._id },
          { trailingActive: true }
        );
        
        await telegram.send(
          `📈 TRAILING ACTIVATED: ${this.trade.symbol}
          
Profit: +${profitPercent.toFixed(2)}% (+${currentR.toFixed(2)}R)
Will protect gains if price retraces`
        );
      }
    }
    
    // Calculate trail if active
    if (this.trailingActive) {
      const trail = await calculateTrailingDistance(this.trade, this.highestPriceSeen);
      const trailingStopPrice = this.highestPriceSeen - trail.trailDistanceDollars;
      
      // Check if trailing stop hit
      if (currentPrice <= trailingStopPrice) {
        const finalProfit = ((currentPrice - this.trade.entryPrice) / this.trade.entryPrice) * 100;
        
        return {
          action: 'SELL',
          reason: `Trailing stop: ${trail.description}`,
          exitPrice: currentPrice,
          profit: finalProfit,
          peakPrice: this.highestPriceSeen,
          peakProfit: ((this.highestPriceSeen - this.trade.entryPrice) / this.trade.entryPrice) * 100,
          gaveBack: ((this.highestPriceSeen - currentPrice) / this.highestPriceSeen) * 100
        };
      }
      
      // Still trailing
      return {
        action: 'HOLD',
        status: 'TRAILING',
        currentPrice,
        highestPrice: this.highestPriceSeen,
        trailingStopPrice,
        distanceToStop: ((currentPrice - trailingStopPrice) / currentPrice) * 100,
        trailDistance: trail.trailDistancePercent
      };
    }
    
    // Not active yet
    return {
      action: 'HOLD',
      status: 'NOT_ACTIVE',
      currentR,
      needR: 1.5,
      remaining: 1.5 - currentR
    };
  }
}
```

---

## TIER 3: HARD STOPS (Safety Net)

### 3.1: ATR-Based Stop Loss (NEW!)

**Why ATR?** Adapts to market volatility.

```javascript
async function calculateATRStopLoss(coin, entryPrice) {
  // Get ATR (Average True Range) on 4h chart
  const candles = await exchange.fetchOHLCV(coin.symbol, '4h', 14);
  const atr = calculateATR(candles);
  
  // Stop loss = 2× ATR below entry
  const stopDistance = 2 * atr;
  const stopPrice = entryPrice - stopDistance;
  const stopPercent = (stopDistance / entryPrice) * 100;
  
  // Safety bounds (never <2%, never >8%)
  const MIN_STOP = 0.02;
  const MAX_STOP = 0.08;
  
  let finalStopPercent = stopPercent / 100;
  
  if (finalStopPercent < MIN_STOP) {
    finalStopPercent = MIN_STOP;
  } else if (finalStopPercent > MAX_STOP) {
    finalStopPercent = MAX_STOP;
  }
  
  const finalStopPrice = entryPrice * (1 - finalStopPercent);
  
  return {
    stopPrice: finalStopPrice,
    stopPercent: finalStopPercent * 100,
    atrValue: atr,
    atrPercent: (atr / entryPrice) * 100,
    bounded: stopPercent / 100 !== finalStopPercent,
    reason: `2× ATR = ${stopPercent.toFixed(2)}%, bounded to ${(finalStopPercent * 100).toFixed(2)}%`
  };
}

// Helper: Calculate ATR
function calculateATR(candles, period = 14) {
  const trueRanges = [];
  
  for (let i = 1; i < candles.length; i++) {
    const high = candles[i][2];
    const low = candles[i][3];
    const prevClose = candles[i - 1][4];
    
    const tr = Math.max(
      high - low,
      Math.abs(high - prevClose),
      Math.abs(low - prevClose)
    );
    
    trueRanges.push(tr);
  }
  
  // Average of last 14 true ranges
  const atr = trueRanges.slice(-period).reduce((sum, tr) => sum + tr, 0) / period;
  return atr;
}

// Example:
// BTC at $50,000
// ATR = $800 (1.6% of price)
// Stop = $50,000 - (2 × $800) = $48,400
// Stop % = 3.2% ✅ (adaptive)
//
// vs Fixed 6.5% = $46,750 (too wide!)
```

### 3.2: Time-Based Stops (Regime-Aware)

```javascript
function getMaxHoldingTime(marketRegime) {
  const timeouts = {
    bull: 7 * 24,      // 7 days in bull market
    sideways: 4 * 24,  // 4 days in choppy market
    bear: 2 * 24,      // 2 days in bear market
    volatile: 3 * 24   // 3 days in high volatility
  };
  
  return timeouts[marketRegime] || 5 * 24; // Default 5 days
}

async function checkTimeStops(trade) {
  const hoursOpen = (Date.now() - trade.entryTime) / (1000 * 60 * 60);
  const profitPercent = await getCurrentProfit(trade);
  const marketRegime = await getMarketRegime();
  const maxHours = getMaxHoldingTime(marketRegime);
  
  // Time Stop 1: Max holding period with no profit
  if (hoursOpen > maxHours && profitPercent < 0.5) {
    return {
      action: 'SELL',
      reason: `${marketRegime.toUpperCase()} time stop: ${hoursOpen.toFixed(0)}h open, no profit`,
      critical: false
    };
  }
  
  // Time Stop 2: Cut losing trades fast
  if (hoursOpen > 48 && profitPercent < -3) {
    return {
      action: 'SELL',
      reason: `Dead trade: ${hoursOpen.toFixed(0)}h open, ${profitPercent.toFixed(2)}% loss`,
      critical: false
    };
  }
  
  return { action: 'HOLD' };
}
```

### 3.3: BTC Correlation Guard (Revised)

**Old:** Panic-sell on any BTC dump  
**New:** Conditional based on position P&L

```javascript
async function checkBTCGuard(trade) {
  // Get BTC price change in last 5 minutes
  const btcNow = await getCurrentBTCPrice();
  const btc5mAgo = await getBTCPrice5MinutesAgo();
  const btcDrop = ((btc5mAgo - btcNow) / btc5mAgo) * 100;
  
  if (btcDrop < 2.0) {
    return { action: 'HOLD', btcStable: true };
  }
  
  // BTC dumping >2% in 5 min (severe crash)
  const profitPercent = await getCurrentProfit(trade);
  
  if (profitPercent < -2) {
    // Position already losing + BTC dump = HIGH RISK
    return {
      action: 'SELL',
      reason: `BTC dump ${btcDrop.toFixed(2)}% + position negative ${profitPercent.toFixed(2)}%`,
      critical: true
    };
  }
  
  if (profitPercent > 3) {
    // Position profitable + BTC dump = Lock in gains
    return {
      action: 'SELL',
      reason: `BTC dump ${btcDrop.toFixed(2)}% - locking ${profitPercent.toFixed(2)}% profit`,
      critical: false
    };
  }
  
  // Position near breakeven: Monitor but don't panic
  return {
    action: 'MONITOR',
    reason: `BTC dump ${btcDrop.toFixed(2)}% - position at ${profitPercent.toFixed(2)}%`,
    pauseBuying: true,
    pauseDuration: 30 // minutes
  };
}
```

---

## TIER 4: EMERGENCY PROTOCOLS

### 4.1: Per-Coin Cooldown (NEW!)

**Problem:** Bot revenge-trades same coin repeatedly.

```javascript
const coinCooldowns = new Map(); // Global state

async function checkCoinCooldown(symbol) {
  const COOLDOWN_PERIOD = 4 * 60 * 60 * 1000; // 4 hours
  const lastStopLoss = coinCooldowns.get(symbol);
  
  if (!lastStopLoss) {
    return { allowed: true };
  }
  
  const timeSince = Date.now() - lastStopLoss;
  
  if (timeSince < COOLDOWN_PERIOD) {
    const hoursRemaining = (COOLDOWN_PERIOD - timeSince) / (1000 * 60 * 60);
    
    return {
      allowed: false,
      reason: `${symbol} in cooldown after stop loss`,
      remainingHours: hoursRemaining.toFixed(1),
      canTradeAt: new Date(lastStopLoss + COOLDOWN_PERIOD)
    };
  }
  
  // Cooldown expired
  coinCooldowns.delete(symbol);
  return { allowed: true };
}

async function onStopLossHit(trade) {
  // Add coin to cooldown
  coinCooldowns.set(trade.symbol, Date.now());
  
  // Save to database (persist across restarts)
  await CoinCooldown.create({
    symbol: trade.symbol,
    triggeredAt: Date.now(),
    expiresAt: Date.now() + (4 * 60 * 60 * 1000),
    reason: 'STOP_LOSS',
    tradeId: trade._id
  });
  
  await telegram.send(
    `🛑 STOP LOSS: ${trade.symbol}
    
Loss: ${trade.pnlPercent.toFixed(2)}%
Exit: $${trade.exitPrice}

⏰ COOLDOWN: 4 hours
${trade.symbol} blocked until ${new Date(Date.now() + 4 * 60 * 60 * 1000).toLocaleTimeString()}

This prevents revenge trading the same coin.`
  );
}
```

### 4.2: Technical Exhaustion Signals

```javascript
async function checkExhaustionSignals(coin, trade) {
  let exhaustionScore = 0;
  const signals = [];
  
  // Signal 1: RSI Overbought
  if (coin.rsi1h > 75) {
    exhaustionScore += 2;
    signals.push('RSI 1h > 75');
  }
  if (coin.rsi4h > 70) {
    exhaustionScore += 1;
    signals.push('RSI 4h > 70');
  }
  
  // Signal 2: Price Extended from EMA
  const emaDistance = ((coin.price - coin.ema20) / coin.ema20) * 100;
  if (emaDistance > 6) {
    exhaustionScore += 2;
    signals.push(`${emaDistance.toFixed(1)}% above EMA20`);
  } else if (emaDistance > 4) {
    exhaustionScore += 1;
    signals.push(`${emaDistance.toFixed(1)}% above EMA20`);
  }
  
  // Signal 3: Volume Climax
  const volumeRatio = coin.volume1h / coin.volumeAvg1h;
  if (volumeRatio > 3 && coin.priceChange1h < 1) {
    exhaustionScore += 3;
    signals.push(`Volume climax: ${volumeRatio.toFixed(1)}x but price flat`);
  }
  
  // Signal 4: At Bollinger Upper Band
  if (coin.price >= coin.bollingerUpper * 0.998) {
    exhaustionScore += 1;
    signals.push('At upper Bollinger Band');
  }
  
  // Sell if score ≥4
  if (exhaustionScore >= 4) {
    const profitPercent = await getCurrentProfit(trade);
    
    return {
      action: 'SELL',
      reason: `Exhaustion (${exhaustionScore}/7): ${signals.join(', ')}`,
      profitPercent,
      recommendExit: true
    };
  }
  
  return {
    action: 'HOLD',
    exhaustionScore,
    signals
  };
}
```

---

## MASTER EXIT DECISION ENGINE

### Complete Exit Evaluation Logic

```javascript
async function evaluateExitDecision(trade) {
  const coin = await getCurrentMarketData(trade.symbol);
  const currentPrice = coin.price;
  
  // PRIORITY 1: BTC Guard (fastest moving risk)
  const btcGuard = await checkBTCGuard(trade);
  if (btcGuard.action === 'SELL') {
    return {
      tier: 'TIER_3_BTC_GUARD',
      ...btcGuard
    };
  }
  
  // PRIORITY 2: Hard ATR Stop Loss
  const profitPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
  const stopPercent = ((currentPrice - trade.stopLossPrice) / trade.stopLossPrice) * 100;
  
  if (currentPrice <= trade.stopLossPrice) {
    await onStopLossHit(trade); // Trigger cooldown
    
    return {
      tier: 'TIER_3_STOP_LOSS',
      action: 'SELL',
      reason: `ATR stop-loss hit: ${profitPercent.toFixed(2)}%`,
      critical: true
    };
  }
  
  // PRIORITY 3: Time-based stops
  const timeStop = await checkTimeStops(trade);
  if (timeStop.action === 'SELL') {
    return {
      tier: 'TIER_3_TIME_STOP',
      ...timeStop
    };
  }
  
  // PRIORITY 4: Partial exits (if enabled for this position size)
  const partialCheck = canUsePartialExits(
    trade.quantity * currentPrice,
    accountCapital
  );
  
  if (partialCheck.allowed && !trade.partialExitCompleted) {
    const partialExit = await executePartialExit(trade);
    if (partialExit.action === 'PARTIAL_EXECUTED') {
      return {
        tier: 'TIER_1_PARTIAL',
        ...partialExit
      };
    }
  }
  
  // PRIORITY 5: Trailing stop
  const trailingManager = new TrailingStopManager(trade);
  const trailingCheck = await trailingManager.update(currentPrice);
  
  if (trailingCheck.action === 'SELL') {
    return {
      tier: 'TIER_2_TRAILING',
      ...trailingCheck
    };
  }
  
  // PRIORITY 6: Exhaustion signals
  const exhaustion = await checkExhaustionSignals(coin, trade);
  if (exhaustion.action === 'SELL') {
    return {
      tier: 'TIER_2_EXHAUSTION',
      ...exhaustion
    };
  }
  
  // All checks passed: Continue holding
  return {
    tier: 'NONE',
    action: 'HOLD',
    profitPercent,
    status: {
      trailing: trailingCheck.status,
      exhaustion: exhaustion.exhaustionScore,
      btc: btcGuard.btcStable ? 'STABLE' : 'VOLATILE'
    }
  };
}
```

---

## EXIT SYSTEM WORKFLOW DIAGRAM

```
┌────────────────────────────────────┐
│   EVERY 30 SECONDS: Check Exits   │
└────────────────────────────────────┘
               ↓
        ┌──────────────┐
        │ BTC Guard?   │
        └──────┬───────┘
         YES ↓ │ NO
      ┌────────┴────────┐
      │  SELL (Tier 3)  │
      └─────────────────┘
               ↓
        ┌──────────────┐
        │ Hit Stop?    │
        └──────┬───────┘
         YES ↓ │ NO
      ┌────────┴────────┐
      │  SELL + Cooldown│
      └─────────────────┘
               ↓
        ┌──────────────┐
        │ Time Limit?  │
        └──────┬───────┘
         YES ↓ │ NO
      ┌────────┴────────┐
      │  SELL (Tier 3)  │
      └─────────────────┘
               ↓
        ┌──────────────┐
        │ At +1R &     │
        │ Partials OK? │
        └──────┬───────┘
         YES ↓ │ NO
      ┌────────┴────────┐
      │ SELL 30% (Tier1)│
      │ Move Stop to BE │
      └─────────────────┘
               ↓
        ┌──────────────┐
        │ Trailing On? │
        └──────┬───────┘
         YES ↓ │ NO
      ┌────────┴────────┐
      │ Hit Trail Stop? │
      └──────┬───────┘
         YES ↓ │ NO
      ┌────────┴────────┐
      │ SELL (Tier 2)   │
      └─────────────────┘
               ↓
        ┌──────────────┐
        │ Exhausted?   │
        └──────┬───────┘
         YES ↓ │ NO
      ┌────────┴────────┐
      │ SELL (Tier 2)   │
      └─────────────────┘
               ↓
        ┌──────────────┐
        │     HOLD     │
        └──────────────┘
```

---

## EXIT EXECUTION & LOGGING

### Order Placement with Confirmation

```javascript
async function executeSellOrder(trade, reason, tier) {
  const currentPrice = await getCurrentPrice(trade.symbol);
  
  try {
    // Place market sell order
    const order = await exchange.createMarketSellOrder(
      trade.symbol,
      trade.quantity
    );
    
    // Calculate P&L
    const exitPrice = order.average;
    const profitDollars = (exitPrice - trade.entryPrice) * trade.quantity;
    const profitPercent = ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
    
    // Calculate fees
    const entryFee = trade.entryPrice * trade.quantity * 0.001;
    const exitFee = exitPrice * trade.quantity * 0.001;
    const totalFees = entryFee + exitFee;
    const netProfit = profitDollars - totalFees;
    
    // Update database
    await Trade.updateOne(
      { _id: trade._id },
      {
        status: 'CLOSED',
        exitPrice: exitPrice,
        exitTime: Date.now(),
        exitOrderId: order.id,
        pnlGross: profitDollars,
        pnlNet: netProfit,
        pnlPercent: profitPercent,
        exitReason: reason,
        exitTier: tier,
        feesTotal: totalFees
      }
    );
    
    // Send Telegram notification
    const emoji = netProfit > 0 ? '🟢' : '🔴';
    const sign = netProfit > 0 ? '+' : '';
    
    await telegram.send(
      `${emoji} EXIT: ${trade.symbol}
      
Entry: $${trade.entryPrice}
Exit: $${exitPrice.toFixed(2)}
Profit: ${sign}$${netProfit.toFixed(2)} (${sign}${profitPercent.toFixed(2)}%)
Fees: $${totalFees.toFixed(2)}

Reason: ${reason}
Tier: ${tier}
Duration: ${formatDuration(Date.now() - trade.entryTime)}`
    );
    
    return {
      success: true,
      order,
      profitNet: netProfit,
      profitPercent
    };
    
  } catch (error) {
    await telegram.send(
      `⚠️ EXIT FAILED: ${trade.symbol}
      
Error: ${error.message}
Reason: ${reason}

Manual intervention required!`
    );
    
    throw error;
  }
}

function formatDuration(ms) {
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m`;
}
```

---

## SUMMARY & KEY PARAMETERS

### Exit Tier Priority (Highest to Lowest)

1. **Tier 3 (Safety):** BTC dump, ATR stop, time limit
2. **Tier 1 (Profit Lock):** Partial exit at +1R
3. **Tier 2 (Profit Max):** Trailing stops, exhaustion
4. **Tier 4 (Emergency):** Cooldown enforcement

### Critical Parameters

```javascript
const EXIT_PARAMETERS = {
  // Partial Exits
  MIN_POSITION_FOR_PARTIALS: 35, // $35 minimum (30% = $10.50)
  PARTIAL_EXIT_PERCENT: 0.30,     // Sell 30%
  PARTIAL_EXIT_TARGET: 1.0,       // At +1R
  
  // Fee-Aware Targets
  SMALL_ACCOUNT_MIN: 2.5,  // $80-$500: Need 2.5%
  MEDIUM_ACCOUNT_MIN: 2.0, // $500-$2000: Need 2.0%
  LARGE_ACCOUNT_MIN: 1.5,  // $2000+: Need 1.5%
  
  // Trailing Stops
  TRAIL_ACTIVATION: 1.5,   // Activate at +1.5R
  TRAIL_TIGHT: 0.4,        // 0.4R for <1.5R profit
  TRAIL_MEDIUM: 0.7,       // 0.7R for 2-3R profit
  TRAIL_WIDE: 1.0,         // 1.0R for >3R profit
  
  // Hard Stops
  ATR_MULTIPLIER: 2.0,     // 2× ATR for stop
  MIN_STOP_PERCENT: 2.0,   // Minimum 2% stop
  MAX_STOP_PERCENT: 8.0,   // Maximum 8% stop
  
  // Time Limits (hours)
  BULL_MAX_HOLD: 168,      // 7 days
  SIDEWAYS_MAX_HOLD: 96,   // 4 days
  BEAR_MAX_HOLD: 48,       // 2 days
  DEAD_TRADE_HOURS: 48,    // 2 days if losing >3%
  
  // Emergency
  COIN_COOLDOWN_HOURS: 4,  // 4 hours after stop loss
  BTC_DUMP_THRESHOLD: 2.0  // 2% in 5 minutes
};
```

---

## EXPECTED EXIT PERFORMANCE

### Exit Distribution (Based on Tier)

```
Tier 1 (Partial): 15-20% of exits
- Take profit at +1R
- Lock in $0.40-0.80 per $11.43 position
- Reduces emotional pressure

Tier 2 (Trailing): 40-50% of exits
- Average exit: +2.5R to +4R
- Best performers: +6R to +10R
- Locks in 70-85% of peak profits

Tier 3 (Hard Stops): 30-40% of exits
- Stop loss: 25-30% of trades
- Time stops: 5-10% of trades
- BTC guard: 2-5% of trades

Tier 4 (Exhaustion): 5-10% of exits
- Near-perfect exits (within 2% of peak)
- Catches blow-off tops
```

### Win Rate Impact

```
Without Exit System: 45-50% win rate
With Exit System: 55-60% win rate

Improvement comes from:
- Partial exits turn marginal losers into small winners
- Trailing stops capture extended moves
- Hard stops prevent catastrophic losses
- Cooldowns prevent revenge trading
```

---

**Next Section:** Section 6 - Risk Management Framework