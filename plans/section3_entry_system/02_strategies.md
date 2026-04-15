# Component: Entry Strategies
**Path:** `src/strategies/`

## Purpose
Implements the 4 distinct logic paths for scoring trade opportunities. Each strategy returns a score (0-Max) and a list of signal reasons.

## 1. Bollinger Mean Reversion
**File:** `src/strategies/bollingerMeanReversion.js`

```javascript
/**
 * Strategy 1: Bollinger Band Mean Reversion
 * Max Score: 25 points
 */
async function bollingerMeanReversion(coin) {
  // Logic: Buy when price is at lower band + validation
  const bb = coin.indicators.bollinger;
  const price = coin.price;
  
  let score = 0;
  const signals = [];

  // 1. Position in Band (0-10 pts)
  const bbp = bb.percentB; // 0 = Lower Band, 100 = Upper Band
  
  if (bbp < 5) {
    score += 10;
    signals.push(`Extreme oversold (BBP: ${bbp.toFixed(1)}%)`);
  } else if (bbp < 15) {
    score += 7;
    signals.push(`Deep oversold (BBP: ${bbp.toFixed(1)}%)`);
  } else if (bbp < 25) {
    score += 4;
    signals.push(`Oversold (BBP: ${bbp.toFixed(1)}%)`);
  }

  // 2. Band Squeeze (0-5 pts)
  if (bb.bandwidth < 12) {
    score += 5;
    signals.push(`Tight squeeze (${bb.bandwidth.toFixed(1)}%)`);
  } else if (bb.bandwidth < 18) {
    score += 3;
    signals.push(`Moderate squeeze (${bb.bandwidth.toFixed(1)}%)`);
  }

  // 3. RSI Confirmation (0-5 pts)
  const rsi = coin.indicators.rsi4h;
  if (rsi > 25 && rsi < 35) {
    score += 5;
    signals.push('RSI confirms oversold but not crash');
  } else if (rsi < 40) {
    score += 3;
    signals.push('RSI mildly oversold');
  }

  // 4. Volume Spike (0-5 pts)
  const volRatio = coin.volume24h / coin.volumeAvg30d;
  if (volRatio > 1.8) {
    score += 5;
    signals.push(`High volume spike (${volRatio.toFixed(2)}x)`);
  } else if (volRatio > 1.3) {
    score += 3;
    signals.push(`Elevated volume (${volRatio.toFixed(2)}x)`);
  }

  return {
    name: 'BollingerMeanReversion',
    score: Math.min(score, 25),
    signals
  };
}
```

## 2. Volume Weighted Momentum (RVOL)
**File:** `src/strategies/volumeMomentum.js`

```javascript
/**
 * Strategy 2: Volume Weighted Momentum
 * Max Score: 20 points
 */
async function volumeMomentum(coin) {
  let score = 0;
  const signals = [];
  
  // 1. Volume Surge (0-8 pts)
  const volRatio = coin.volume24h / coin.volumeAvg30d;
  
  if (volRatio > 2.5) {
    score += 8;
    signals.push(`Massive accumulation (${volRatio.toFixed(1)}x)`);
  } else if (volRatio > 2.0) {
    score += 6;
    signals.push(`Strong accumulation (${volRatio.toFixed(1)}x)`);
  } else if (volRatio > 1.5) {
    score += 4;
    signals.push(`High volume (${volRatio.toFixed(1)}x)`);
  }

  // 2. Price vs VWAP (0-5 pts)
  const vwap = coin.indicators.vwap;
  const vwapDiff = ((coin.price - vwap) / vwap) * 100;
  
  if (vwapDiff > -2 && vwapDiff < 1) {
    score += 5;
    signals.push('Price near/above VWAP (Bullish)');
  } else if (vwapDiff < -2 && vwapDiff > -5) {
    score += 3;
    signals.push('Price below VWAP recovery zone');
  }

  // 3. Volume Trend (0-4 pts)
  if (coin.volumeAvg7d > coin.volumeAvg30d * 1.3) {
    score += 4;
    signals.push('Growing interest (7d > 30d vol)');
  }

  // 4. Low Volume Pullback (0-3 pts)
  if (coin.priceChange24h < -3 && volRatio < 0.9) {
    score += 3;
    signals.push('Healthy pullback on low volume');
  }

  return {
    name: 'VolumeMomentum',
    score: Math.min(score, 20),
    signals
  };
}
```

## 3. RSI Divergence
**File:** `src/strategies/rsiDivergence.js`

```javascript
/**
 * Strategy 3: RSI Divergence
 * Max Score: 30 points
 */
async function rsiDivergence(coin) {
  let score = 0;
  const signals = [];

  // This requires complex pattern detection helper
  const divergence = coin.indicators.divergence4h; // 'BULLISH', 'HIDDEN_BULLISH', 'NONE'
  
  // 1. Bullish Divergence (0-12 pts)
  if (divergence === 'BULLISH') {
    score += 12;
    signals.push('🔥 4H Bullish Divergence');
  } else if (divergence === 'HIDDEN_BULLISH') {
    score += 8;
    signals.push('Hidden Bullish Divergence');
  }

  // 2. Daily Oversold + 4H Recovery (0-8 pts)
  const rsiDaily = coin.indicators.rsiDaily;
  const rsi4h = coin.indicators.rsi4h;
  
  if (rsiDaily < 35 && rsi4h > 35 && rsi4h < 50) {
    score += 8;
    signals.push('Daily oversold + 4H recovering');
  }

  // 3. Triple Timeframe Alignment (0-6 pts)
  const rsi1h = coin.indicators.rsi1h;
  if (rsi1h < 35 && rsi4h < 40 && rsiDaily < 45) {
    score += 6;
    signals.push('Multi-timeframe oversold alignment');
  }

  // 4. RSI Momentum (0-4 pts)
  // (Simplified for example)
  if (rsi1h > coin.prevRsi1h + 8) {
    score += 4;
    signals.push('Strong RSI momentum surge');
  }

  return {
    name: 'RSIDivergence',
    score: Math.min(score, 30),
    signals
  };
}
```

## 4. Support/Resistance Zones
**File:** `src/strategies/supportResistance.js`

```javascript
/**
 * Strategy 4: Support & Resistance Zones
 * Max Score: 15 points
 */
async function supportResistance(coin) {
  let score = 0;
  const signals = [];
  const price = coin.price;

  // 1. Yesterday's Low (0-6 pts)
  const yLow = coin.candlesDaily[coin.candlesDaily.length - 2].low;
  const distYLow = Math.abs((price - yLow) / yLow) * 100;
  
  if (distYLow < 1) {
    score += 6;
    signals.push(`At yesterday low $${yLow}`);
  } else if (distYLow < 2) {
    score += 4;
    signals.push(`Near yesterday low $${yLow}`);
  }

  // 2. Weekly Low (0-6 pts)
  // Logic to find lowest of last 7 daily candles
  // ...
  
  // 3. Psychological Levels (0-3 pts)
  const roundLevels = [10, 50, 100, 1000, 10000];
  for (const level of roundLevels) {
    const dist = Math.abs((price - level) / level) * 100;
    if (dist < 1) {
      score += 3;
      signals.push(`Psychological level $${level}`);
      break;
    }
  }

  return {
    name: 'SupportResistance',
    score: Math.min(score, 15),
    signals
  };
}
```
