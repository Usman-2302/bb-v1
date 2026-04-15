# Implement: Logger Service

**File to create:** `src/services/LoggerService.js`  
**Time estimate:** 30 minutes  
**Depends on:** Winston (`npm install winston`)

---

## 📋 What This File Does

Implements the **"Transparency & Auditability"** principle:
> "Every decision is logged with reasoning"

- Creates structured logs for all system activity
- Special "trade" log level for trade decisions
- Logs to console AND files

---

## 💻 Complete Code

```javascript
/**
 * @fileoverview Centralized logging service using Winston
 * 
 * PRINCIPLE: Every decision must be traceable
 * - Trade logs include WHY decisions were made
 * - Error logs include context for debugging
 * - All logs are timestamped and structured
 */

import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.join(__dirname, '../../logs');

// ============================================
// CUSTOM LOG LEVELS
// ============================================

const customLevels = {
  levels: {
    error: 0,
    warn: 1,
    trade: 2,    // Custom level for trade activity
    info: 3,
    debug: 4
  },
  colors: {
    error: 'red',
    warn: 'yellow',
    trade: 'green',
    info: 'blue',
    debug: 'gray'
  }
};

winston.addColors(customLevels.colors);

// ============================================
// FORMAT DEFINITIONS
// ============================================

const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? 
      `\n${JSON.stringify(meta, null, 2)}` : '';
    return `[${timestamp}] ${level}: ${message}${metaStr}`;
  })
);

const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.json()
);

// ============================================
// LOGGER INSTANCE
// ============================================

const logger = winston.createLogger({
  levels: customLevels.levels,
  level: process.env.LOG_LEVEL || 'info',
  
  transports: [
    // Console output (all levels)
    new winston.transports.Console({
      format: consoleFormat
    }),
    
    // Error file (errors only)
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      format: fileFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    
    // Trade file (trade decisions only)
    new winston.transports.File({
      filename: path.join(logsDir, 'trades.log'),
      level: 'trade',
      format: fileFormat,
      maxsize: 5242880,
      maxFiles: 10
    }),
    
    // Combined log (everything)
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log'),
      format: fileFormat,
      maxsize: 5242880,
      maxFiles: 5
    })
  ]
});

// ============================================
// TRADE-SPECIFIC LOGGING
// ============================================

/**
 * Log a trade decision with full reasoning
 * @param {string} action - BUY, SELL, WAIT, SKIP
 * @param {Object} details - All decision details
 */
export function logTrade(action, details) {
  logger.log('trade', `${action} ${details.symbol || 'UNKNOWN'}`, {
    action,
    symbol: details.symbol,
    price: details.price,
    amount: details.amount,
    
    // WHY was this decision made?
    reasoning: {
      entryScore: details.entryScore,
      scoreBreakdown: details.scoreBreakdown,
      safetyGates: details.safetyGates,
      regime: details.regime
    },
    
    // Risk details
    risk: {
      stopPrice: details.stopPrice,
      stopPercent: details.stopPercent,
      riskAmount: details.riskAmount,
      riskPercent: details.riskPercent
    },
    
    // Trade metadata
    meta: {
      bulletId: details.bulletId,
      tradeId: details.tradeId,
      timestamp: new Date().toISOString()
    }
  });
}

/**
 * Log a safety gate result
 * @param {string} gateName - Name of the gate
 * @param {boolean} passed - Did it pass?
 * @param {string} reason - Why passed/failed
 */
export function logGateCheck(gateName, passed, reason) {
  const level = passed ? 'debug' : 'info';
  logger.log(level, `Gate ${gateName}: ${passed ? 'PASS' : 'FAIL'}`, {
    gate: gateName,
    passed,
    reason
  });
}

/**
 * Log performance metrics
 * @param {Object} metrics - Current performance data
 */
export function logPerformance(metrics) {
  logger.info('Performance Update', {
    winRate: metrics.winRate,
    profitFactor: metrics.profitFactor,
    totalTrades: metrics.totalTrades,
    drawdown: metrics.drawdown,
    portfolioHeat: metrics.portfolioHeat
  });
}

// ============================================
// CONVENIENCE METHODS
// ============================================

export const info = (message, meta = {}) => logger.info(message, meta);
export const warn = (message, meta = {}) => logger.warn(message, meta);
export const error = (message, meta = {}) => logger.error(message, meta);
export const debug = (message, meta = {}) => logger.debug(message, meta);

export default {
  logger,
  logTrade,
  logGateCheck,
  logPerformance,
  info,
  warn,
  error,
  debug
};
```

---

## 🎯 Usage Examples

```javascript
import { logTrade, logGateCheck, info, error } from './services/LoggerService.js';

// Log a trade decision
logTrade('BUY', {
  symbol: 'ETHUSDT',
  price: 3245.67,
  amount: 11.43,
  entryScore: 68,
  scoreBreakdown: {
    priceDip: 3,
    rsiRecovery: 3,
    volume: 2,
    confluence: 5
  },
  safetyGates: {
    ema200: 'PASS',
    portfolioHeat: 'PASS - 3.2%'
  },
  stopPrice: 3080.45,
  stopPercent: 5.1,
  riskAmount: 0.58,
  riskPercent: 0.73,
  bulletId: '3/7'
});

// Log a safety gate check
logGateCheck('PORTFOLIO_HEAT', true, 'Heat 3.2% < 8% limit');
logGateCheck('DAILY_LOSS', false, 'Already lost 2.1% today');

// General logging
info('System started', { capital: 80, regime: 'bull' });
error('API timeout', { api: 'Binance', retry: 3 });
```

---

## 📁 Log File Outputs

```
logs/
├── error.log      ← Only errors
├── trades.log     ← Only trade decisions (BUY/SELL/etc)
└── combined.log   ← Everything
```

---

## 🧪 How to Test

```bash
# Create logs directory first
mkdir logs

# Test logger
node -e "
import('./src/services/LoggerService.js').then(logger => {
  logger.info('Test info message');
  logger.logTrade('BUY', { symbol: 'BTCUSDT', price: 50000 });
  console.log('Check logs/ folder for output');
});
"
```

---

## 📖 Next Step

After completing this file → [05_performance_metrics.md](./05_performance_metrics.md)
