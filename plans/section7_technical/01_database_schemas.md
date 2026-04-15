# Component: Database Schemas
**Path:** `src/models/`

## Purpose
Defines the Mongoose schemas for persistent storage.

## 1. Trade Schema
**File:** `src/models/Trade.js`

```javascript
/* src/models/Trade.js */
const mongoose = require('mongoose');

const TradeSchema = new mongoose.Schema({
  symbol: { type: String, required: true, index: true },
  status: { type: String, enum: ['OPEN', 'CLOSED'], default: 'OPEN' },
  
  // Entry Data
  entryPrice: Number,
  quantity: Number,
  entryTime: { type: Date, default: Date.now },
  entryScore: Number,
  entrySignals: [String],
  
  // Exit Indicators (Tier 2/3)
  stopLossPrice: Number,
  highWaterMark: Number, // For trailing stops
  
  // Exit Data
  exitPrice: Number,
  exitTime: Date,
  exitReason: String, // 'TRAILING_STOP', 'TAKE_PROFIT', 'STOP_LOSS'
  
  // Performance
  pnl: Number,
  pnlPercent: Number,
  fees: Number,
  
  bulletId: Number
});

module.exports = mongoose.model('Trade', TradeSchema);
```

## 2. Market State Schema
**File:** `src/models/MarketState.js`

```javascript
/* src/models/MarketState.js */
const mongoose = require('mongoose');

const MarketStateSchema = new mongoose.Schema({
  _id: { type: String, default: 'GLOBAL' }, // Singleton
  
  regime: { type: String, enum: ['bull', 'bear', 'sideways'], default: 'sideways' },
  btcTrend: String, // 'UP', 'DOWN'
  fearGreedIndex: Number,
  
  // Portfolio State
  totalCapital: Number,
  availableCapital: Number,
  activeBullets: Number,
  
  // Daily Caps
  dailyStartBalance: Number,
  dailyLoss: Number,
  isTradingPaused: { type: Boolean, default: false },
  
  lastUpdated: { type: Date, default: Date.now }
});

module.exports = mongoose.model('MarketState', MarketStateSchema);
```
