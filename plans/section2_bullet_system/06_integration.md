# Implement: System Integration

**Purpose:** How to integrate all Section 2 components into the trading system  
**Time estimate:** 30 minutes  
**Depends on:** All previous Section 2 files

---

## 📋 What This File Does

Shows how to:
1. Use BulletManager in pre-trade validation
2. Log bullet usage after trades
3. Send Telegram notifications
4. Run unit tests to validate everything

---

## 🔄 Pre-Trade Validation Flow

```javascript
/**
 * @fileoverview Pre-trade validation using BulletManager
 * Use this in your EntryController before placing any trade
 */

import BulletManager from '../risk/BulletManager.js';
import { calculateATRStop, getSizingMethod } from '../utils/atrPositionSizing.js';
import { evaluateProfitTarget } from '../utils/feeCalculations.js';
import { RiskLimitError, PositionSizeError } from '../utils/errors.js';
import { logTrade, info } from '../services/LoggerService.js';

/**
 * Validate all bullet-related checks before opening a trade
 * @param {string} symbol - Coin symbol (e.g., 'ETHUSDT')
 * @param {number} entryPrice - Planned entry price
 * @param {number} atr - Current ATR for the coin
 * @returns {Promise<Object>} Validation result with position sizing
 */
export async function validateBulletAllocation(symbol, entryPrice, atr) {
  // Step 1: Get current capital and regime
  const capital = await getCurrentCapital();
  const regime = await getMarketRegime();
  
  // Step 2: Initialize BulletManager
  const bulletManager = new BulletManager(capital, regime);
  
  // Step 3: Check if bullets available
  const bulletCheck = await bulletManager.canOpenNewPosition();
  
  if (!bulletCheck.allowed) {
    info('Trade blocked by bullet availability', { symbol, reason: bulletCheck.reason });
    return {
      approved: false,
      reason: bulletCheck.reason,
      gate: 'BULLET_AVAILABILITY'
    };
  }
  
  // Step 4: Determine sizing method
  const sizingMethod = getSizingMethod(capital, atr !== null);
  let positionSize = bulletCheck.bulletSize;
  let stopData;
  
  if (sizingMethod.useATR && atr) {
    // ATR-based sizing
    stopData = calculateATRStop(entryPrice, atr);
    // For now, use bullet size (ATR can adjust in advanced mode)
  } else {
    // Fixed bullet sizing with default stop
    stopData = {
      stopPrice: entryPrice * (1 - 0.065),
      stopPercent: 6.5
    };
  }
  
  // Step 5: Calculate risk
  const riskAmount = positionSize * (stopData.stopPercent / 100);
  const riskPercent = (riskAmount / capital) * 100;
  
  // Step 6: Validate risk limit (max 1.5%)
  if (riskPercent > 1.5) {
    return {
      approved: false,
      reason: `Risk too high: ${riskPercent.toFixed(2)}% > 1.5% limit`,
      gate: 'RISK_LIMIT'
    };
  }
  
  // Step 7: Get exit strategy and profit target
  const exitStrategy = bulletManager.getExitStrategy(positionSize);
  const profitTarget = bulletManager.getMinimumProfitTarget();
  
  // ALL CHECKS PASSED
  return {
    approved: true,
    bulletSize: positionSize,
    bulletId: `${bulletCheck.current + 1}/${bulletManager.config.totalBullets}`,
    
    stop: {
      price: stopData.stopPrice,
      percent: stopData.stopPercent,
      method: sizingMethod.useATR ? 'ATR' : 'FIXED'
    },
    
    risk: {
      amount: Number(riskAmount.toFixed(2)),
      percent: Number(riskPercent.toFixed(2))
    },
    
    exitStrategy: exitStrategy,
    profitTarget: profitTarget,
    
    meta: {
      capital: capital,
      regime: regime,
      availableBullets: bulletCheck.available
    }
  };
}
```

---

## 📝 Post-Trade Logging

```javascript
/**
 * Log bullet usage after trade is placed
 * @param {Object} trade - Trade details from database
 */
export async function logBulletUsage(trade) {
  const bulletManager = new BulletManager(trade.capitalAtEntry, trade.regime);
  const summary = bulletManager.getSummary();
  
  // Update trade record with bullet config
  await Trade.updateOne(
    { _id: trade._id },
    {
      $set: {
        bulletConfig: {
          totalBullets: summary.bullets.total,
          bulletId: trade.bulletId,
          bulletSize: summary.bullets.size,
          riskPerBullet: summary.risk.perBullet,
          exitStrategy: trade.exitStrategy.strategy,
          profitTarget: summary.profitTarget.percent
        }
      }
    }
  );
  
  // Log for debugging
  logTrade('BULLET_DEPLOYED', {
    symbol: trade.symbol,
    bulletId: trade.bulletId,
    size: summary.bullets.size,
    risk: summary.risk.percentPerBullet
  });
}
```

---

## 📱 Telegram Notification Format

```javascript
/**
 * Send bullet deployment notification
 * @param {Object} trade - Trade details
 */
async function sendBulletNotification(trade) {
  const bulletManager = new BulletManager(trade.capitalAtEntry, trade.regime);
  const openCount = await Trade.countDocuments({ status: 'OPEN' });
  const summary = bulletManager.getSummary();
  
  const message = `
🔫 *BULLET DEPLOYED*

*Coin:* ${trade.symbol}
*Bullet:* ${trade.bulletId}
*Size:* $${summary.bullets.size}
*Risk:* $${summary.risk.perBullet} (${summary.risk.percentPerBullet}%)

*Entry:* $${trade.entryPrice}
*Stop:* $${trade.stopPrice} (${trade.stopPercent}%)
*Target:* +${summary.profitTarget.percent}%

*Exit Mode:* ${trade.exitStrategy.strategy === 'FULL_POSITION' ? '📊 Full Position' : '📈 Partial + Trail'}

━━━━━━━━━━━━━━━━
*Active:* ${openCount}/${summary.bullets.maxConcurrent}
*Regime:* ${trade.regime.toUpperCase()}
`;
  
  await telegram.send(message, { parse_mode: 'Markdown' });
}
```

---

## 🧪 Complete Test Suite

Create `tests/unit/bulletManager.test.js`:

```javascript
import BulletManager from '../../src/risk/BulletManager.js';
import SmallAccountManager from '../../src/risk/SmallAccountManager.js';
import { calculateATRPositionSize, calculateATRStop } from '../../src/utils/atrPositionSizing.js';
import { calculateNetProfit, evaluateProfitTarget } from '../../src/utils/feeCalculations.js';

describe('BulletManager', () => {
  describe('Dynamic Bullet Calculation', () => {
    test('$80 capital should have 7 bullets', () => {
      const manager = new BulletManager(80, 'bull');
      expect(manager.config.totalBullets).toBe(7);
      expect(manager.config.bulletSize).toBeCloseTo(11.43, 1);
      expect(manager.config.riskPercent).toBeCloseTo(0.93, 1);
    });
    
    test('$500 capital should have 18 bullets', () => {
      const manager = new BulletManager(500, 'bull');
      expect(manager.config.totalBullets).toBe(18);
    });
    
    test('$2000 capital should cap at 20 bullets', () => {
      const manager = new BulletManager(2000, 'bull');
      expect(manager.config.totalBullets).toBe(20);
    });
  });
  
  describe('Regime Adjustments', () => {
    test('bear market should reduce max active to 40%', () => {
      const manager = new BulletManager(1000, 'bear');
      expect(manager.getMaxActiveBullets()).toBe(3); // 8 × 0.4
    });
    
    test('volatile market should reduce to 60%', () => {
      const manager = new BulletManager(1000, 'volatile');
      expect(manager.getMaxActiveBullets()).toBe(4); // 8 × 0.6 = 4.8 → 4
    });
    
    test('bull market should allow full capacity', () => {
      const manager = new BulletManager(1000, 'bull');
      expect(manager.getMaxActiveBullets()).toBe(8);
    });
  });
  
  describe('Exit Strategies', () => {
    test('$11 position should not allow partial exits', () => {
      const manager = new BulletManager(80, 'bull');
      const exit = manager.getExitStrategy(11);
      expect(exit.usePartials).toBe(false);
      expect(exit.strategy).toBe('FULL_POSITION');
    });
    
    test('$50 position should allow partial exits', () => {
      const manager = new BulletManager(500, 'bull');
      const exit = manager.getExitStrategy(50);
      expect(exit.usePartials).toBe(true);
      expect(exit.partialPercent).toBe(30);
    });
  });
});

describe('SmallAccountManager', () => {
  test('detects when partials are not possible', () => {
    const manager = new SmallAccountManager(80);
    const check = manager.canUsePartialExits(11.43);
    expect(check.allowed).toBe(false);
  });
  
  test('$80 account classified as SMALL', () => {
    const manager = new SmallAccountManager(80);
    expect(manager.getAccountClassification().tier).toBe('SMALL');
  });
});

describe('ATR Position Sizing', () => {
  test('low ATR should result in larger position', () => {
    const result = calculateATRPositionSize(80, 50000, 500);
    expect(result.stopPercent).toBe(2); // Min bound
    expect(result.positionSize).toBe(40); // Larger position
  });
  
  test('high ATR should result in smaller position', () => {
    const result = calculateATRPositionSize(80, 50000, 2500);
    expect(result.stopPercent).toBe(8); // Max bound
    expect(result.positionSize).toBe(10); // Smaller position
  });
  
  test('risk amount should always be 1%', () => {
    const low = calculateATRPositionSize(80, 50000, 500);
    const high = calculateATRPositionSize(80, 50000, 2500);
    expect(low.riskAmount).toBe(0.80);
    expect(high.riskAmount).toBe(0.80);
  });
});

describe('Fee Calculations', () => {
  test('calculates correct net profit', () => {
    const result = calculateNetProfit(11.43, 2.5);
    expect(result.grossProfit).toBeCloseTo(0.286, 2);
    expect(result.totalFees).toBeCloseTo(0.023, 2);
    expect(result.isProfitable).toBe(true);
  });
  
  test('small account needs 2.5% target', () => {
    const result = evaluateProfitTarget(80, 11.43, 2.0);
    expect(result.meetsTarget).toBe(false);
    expect(result.needMore).toBeCloseTo(0.5, 1);
  });
});
```

**Run tests:**
```bash
npm test tests/unit/bulletManager.test.js
```

---

## ✅ Section 2 Complete Checklist

After implementing all files, verify:

- [ ] **Scaling works correctly:**
  - $80 → 7 bullets, 0.93% risk ✅
  - $500 → 18 bullets, 0.36% risk ✅
  - $2000 → 20 bullets (capped), 0.33% risk ✅

- [ ] **Regime limits work:**
  - Bull: 8 max concurrent ✅
  - Bear: 3 max concurrent ✅
  - Volatile: 4 max concurrent ✅

- [ ] **Partial exit detection works:**
  - $11.43 position → No partials ✅
  - $50 position → Partials allowed ✅

- [ ] **Fee calculations correct:**
  - Break-even: 0.2% ✅
  - Small account target: 2.5% ✅

- [ ] **ATR sizing bounded:**
  - Min stop: 2% ✅
  - Max stop: 8% ✅

---

## 🎉 Section 2 Complete!

**Move to:** [Section 3: Entry System](../section3_entry_system/00_overview.md) (when created)
