# Section 3: Entry System Implementation Guide

## Overview
The Entry System is the "brain" of the bot, responsible for finding high-quality trade opportunities. It uses **4 independent strategies** running in parallel, combined with a **confluence engine** to score every potential trade out of 100 points.

## Core Philosophy
- **Score-Based Trading:** We don't just "buy on signal". We calculate a score (0-100).
- **Confluence is King:** A single signal is weak. Multiple aligned signals are strong.
- **Regime Adaptive:** The required score to buy changes based on market conditions (Bull=60, Bear=75).

## Implementation Order
1. **`01_indicators.md`**: Implement the core math (RSI, Bollinger, ATR, VWAP).
2. **`02_strategies.md`**: Implement the 4 individual strategy logic.
3. **`03_scoring_engine.md`**: Implement the master scorer and confluence bonuses.
4. **`04_integration.md`**: Wire it all together with tests.

## File Structure
```
src/
├── indicators/
│   ├── technical.js       # RSI, Bollinger, SMA, EMA math
│   ├── volume.js          # VWAP, Volume Profile
│   └── patterns.js        # Divergence detection
├── strategies/
│   ├── meanReversion.js   # Strategy 1: Bollinger Band
│   ├── momentum.js        # Strategy 2: Volume Weighted
│   ├── divergence.js      # Strategy 3: RSI Divergence
│   └── supplyDemand.js    # Strategy 4: Support/Resistance
└── engine/
    └── ScoringEngine.js   # Master aggregation logic
```

## Key Dependencies
- `technicalindicators` (npm package for standard calc checking)
- `ccxt` (for OHLCV data)

## Next Step
- Start with `01_indicators.md` to build the mathematical foundation.
