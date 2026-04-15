# Section 2: Bullet System - Implementation Guide

**Purpose:** This is the master guide for Section 2. Read this FIRST before implementing any files.

---

## 🗂️ Files in This Section

| Order | File | Purpose |
|-------|------|---------|
| 1 | [00_overview.md](./00_overview.md) | Section summary (this file) |
| 2 | [01_bullet_config.md](./01_bullet_config.md) | Configuration constants |
| 3 | [02_bullet_manager.md](./02_bullet_manager.md) | Main BulletManager class |
| 4 | [03_small_account.md](./03_small_account.md) | Small account handling |
| 5 | [04_fee_calculations.md](./04_fee_calculations.md) | Fee-aware profit logic |
| 6 | [05_atr_sizing.md](./05_atr_sizing.md) | ATR position sizing |
| 7 | [06_integration.md](./06_integration.md) | How to integrate with trading system |

---

## 📋 Implementation Order

```
START HERE (after Section 1)
    │
    ▼
┌─────────────────────────────────────┐
│ Step 1: config/bulletConfig.js      │
│ - All bullet-related constants      │
│ - Regime multipliers                │
│ - Takes: 10 minutes                 │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│ Step 2: src/utils/feeCalculations.js│
│ - Fee logic (simple, no deps)       │
│ - Min profit targets                │
│ - Takes: 15 minutes                 │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│ Step 3: src/utils/atrPositionSizing.js│
│ - Volatility-adjusted sizing        │
│ - Stop loss bounds (2-8%)          │
│ - Takes: 20 minutes                 │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│ Step 4: src/risk/SmallAccountManager.js│
│ - Exchange minimum handling         │
│ - Partial exit restrictions         │
│ - Takes: 20 minutes                 │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│ Step 5: src/risk/BulletManager.js   │
│ - Main class (combines all above)   │
│ - 6 core methods                    │
│ - Takes: 45 minutes                 │
└─────────────────────────────────────┘
    │
    ▼
┌─────────────────────────────────────┐
│ Step 6: Integration & Testing       │
│ - Pre-trade validation              │
│ - Post-trade logging               │
│ - Unit tests                        │
│ - Takes: 30 minutes                 │
└─────────────────────────────────────┘
    │
    ▼
SECTION 2 COMPLETE → Move to Section 3
```

---

## 🧮 Key Formulas Reference

### Dynamic Bullet Formula
```javascript
idealBulletSize = totalCapital × 0.06  // Target 6%
minSafeSize = 10 × 1.15                // $11.50 (above Binance min)
bulletCount = floor(capital / max(idealSize, minSafeSize))
bulletCount = clamp(bulletCount, 5, 20) // Min 5, Max 20
activeBullets = bulletCount - 1         // Reserve 1
```

### Risk Per Trade
```javascript
riskPerBullet = bulletSize × 0.065     // 6.5% stop
riskPercent = riskPerBullet / totalCapital // Should be ~1%
```

### Regime Adjustment
```javascript
regimeMultipliers = { bull: 1.0, sideways: 1.0, bear: 0.4, volatile: 0.6 }
maxActive = min(activeBullets, 8) × regimeMultiplier
```

---

## ✅ Completion Checklist

- [ ] `config/bulletConfig.js` created
- [ ] `src/utils/feeCalculations.js` created
- [ ] `src/utils/atrPositionSizing.js` created
- [ ] `src/risk/SmallAccountManager.js` created
- [ ] `src/risk/BulletManager.js` created
- [ ] Unit tests: `tests/unit/bulletManager.test.js`
- [ ] Validation: Tested with $80, $500, $2000 capital

---

## 📊 Quick Reference: Scaling Table

| Capital | Bullets | Active | Size | Risk % |
|---------|---------|--------|------|--------|
| $80 | 7 | 6 | $11.43 | 0.93% |
| $500 | 18 | 17 | $27.78 | 0.36% |
| $2000 | 20 | 19 | $100 | 0.33% |

---

## 🔗 Dependencies

**From Section 1:**
- `CORE_CONSTANTS.MAX_RISK_PER_TRADE`
- `CORE_CONSTANTS.MAX_PORTFOLIO_HEAT`
- `LoggerService` for logging
- Error classes for fail-safe handling

**Required NEW:**
- MongoDB `Trade` model (for counting open positions)
- ATR calculation function (will be created in Section 3)

---

## 📖 Read Next

Start with → [01_bullet_config.md](./01_bullet_config.md)
