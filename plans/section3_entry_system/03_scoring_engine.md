# Component: Master Scoring Engine
**Path:** `src/engine/ScoringEngine.js`

## Purpose
Aggregates scores from all 4 strategies, applies confluence bonuses, and determines the final recommendation based on market regime.

## Implementation Details

```javascript
// src/engine/ScoringEngine.js

const strategies = require('../strategies');

class ScoringEngine {
  constructor(marketState) {
    this.marketState = marketState; // Access to regime, fear/greed
  }

  async calculateScore(coin) {
    // 1. Run all strategies in parallel
    const [bollinger, volume, rsi, support] = await Promise.all([
      strategies.bollingerMeanReversion(coin),
      strategies.volumeMomentum(coin),
      strategies.rsiDivergence(coin),
      strategies.supportResistance(coin)
    ]);

    // 2. Sentiment Bonus (0-10 pts)
    const sentiment = this.calculateSentimentScore(this.marketState.fearGreedIndex);

    // 3. Base Score
    const baseScore = bollinger.score + volume.score + rsi.score + support.score + sentiment.score;

    // 4. Confluence Bonuses (Max 10 pts)
    const confluence = this.calculateConfluence({ bollinger, volume, rsi, support }, coin);

    // 5. Final Score
    const totalScore = baseScore + confluence.points;

    // 6. Recommendation
    const threshold = this.getThreshold(this.marketState.regime);
    const action = totalScore >= threshold ? 'BUY' : 'WAIT';

    return {
      symbol: coin.symbol,
      totalScore,
      action,
      threshold,
      breakdown: {
        bollinger: bollinger.score,
        volume: volume.score,
        rsi: rsi.score,
        support: support.score,
        sentiment: sentiment.score,
        confluence: confluence.points
      },
      signals: [
        ...bollinger.signals,
        ...volume.signals,
        ...rsi.signals,
        ...support.signals,
        ...sentiment.signals,
        ...confluence.reasons
      ]
    };
  }

  calculateSentimentScore(fearGreed) {
    // Contrarian: Buy Fear
    let score = 0;
    const signals = [];
    
    if (fearGreed < 15) { 
      score = 10; 
      signals.push(`Extreme Fear (${fearGreed})`);
    } else if (fearGreed < 25) { 
      score = 8; 
      signals.push(`Extreme Fear (${fearGreed})`);
    } else if (fearGreed > 75) { 
      score = -5; // Penalty for greed
      signals.push(`Extreme Greed (${fearGreed})`);
    }
    
    return { score, signals };
  }

  calculateConfluence(results, coin) {
    let points = 0;
    const reasons = [];

    // Helper checks
    const hasDivergence = results.rsi.signals.some(s => s.includes('Divergence'));
    const highVolume = results.volume.score >= 10;
    const atSupport = results.support.score >= 4;
    const oversold = results.bollinger.score >= 7;

    // Setup 1: Divergence + Volume
    if (hasDivergence && highVolume) {
      points += 6;
      reasons.push('🔥 RSI Divergence + High Volume');
    }

    // Setup 2: Oversold + Support
    if (oversold && atSupport) {
      points += 4;
      reasons.push('Oversold at Support Zone');
    }

    return { 
      points: Math.min(points, 10), 
      reasons 
    };
  }

  getThreshold(regime) {
    switch (regime) {
      case 'bull': return 55; // Aggressive
      case 'bear': return 75; // Conservative
      default: return 60;     // Normal
    }
  }
}

module.exports = ScoringEngine;
```

## Testing Logic
Create `test_scoring.js` to simulate a perfect trade scenario:
1. Mock a coin object with perfect indicators (Low RSI, Low BBP, High Volume).
2. Run `calculateScore(mockCoin)`.
3. Expect Score > 80 and Action = 'BUY'.
