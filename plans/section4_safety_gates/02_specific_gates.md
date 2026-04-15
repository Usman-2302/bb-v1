# Component: Specific Safety Gates
**Path:** `src/risk/gates/`

## Purpose
Implementation of individual gate logic. These are pure functions or simple classes that return true/false and a reason.

## 1. Portfolio Heat Gate
**File:** `src/risk/gates/capitalGates.js`

```javascript
/**
 * Gate 4: Portfolio Heat
 * Prevent overexposure (Max 8% total risk)
 */
function checkHeat(portfolio, currentPrice) {
  const MAX_HEAT = 0.08;
  const currentHeat = portfolio.totalRiskExposure / portfolio.totalCapital;
  
  if (currentHeat >= MAX_HEAT) {
    return {
      passed: false,
      gate: 'PortfolioHeat',
      reason: `Heat ${(currentHeat*100).toFixed(1)}% exceeds limit (8%)`
    };
  }
  
  return { passed: true, warning: currentHeat > 0.06 ? 'Heat Warning' : null };
}

/**
 * Gate 5: Bullet Availability
 */
function checkBullets(portfolio) {
  if (portfolio.activePositions >= portfolio.maxBullets) {
    return {
      passed: false,
      gate: 'BulletAvailability',
      reason: `All ${portfolio.maxBullets} bullets active`
    };
  }
  return { passed: true };
}
```

## 2. Trend & Market Gates
**File:** `src/risk/gates/marketGates.js`

```javascript
/**
 * Gate 1: EMA Trend Filter (HARD GATE)
 */
function checkTrend(coin) {
  const price = coin.price;
  const ema200 = coin.indicators.ema200;
  
  // Primary Rule: Price > EMA200
  if (price < ema200) {
    // Exception: Confirmed Reversal Pattern?
    if (checkReversal(coin)) {
      return { 
        passed: true, 
        warning: 'Counter-trend trade (Reversal Confirmed)' 
      };
    }
    
    return {
      passed: false,
      gate: 'EMATrend',
      reason: `Price ($${price}) below EMA200 ($${ema200})`
    };
  }
  
  return { passed: true };
}

/**
 * Gate 3: BTC Stability
 */
function checkBTCStability(btcData) {
  const change5m = btcData.change5m; // Percent change last 5 min
  
  if (Math.abs(change5m) > 1.5) {
    return {
      passed: false,
      gate: 'BTCStability',
      reason: `BTC volatile (${change5m > 0 ? '+' : ''}${change5m}%)`
    };
  }
  return { passed: true };
}
```

## 3. Asset Specific Gates
**File:** `src/risk/gates/assetGates.js`

```javascript
/**
 * Gate 7: Correlation Limit
 * Don't hold too many assets moving together
 */
function checkCorrelation(portfolio, newSymbol) {
  const CORRELATION_LIMIT = 4;
  const correlatedCount = countCorrelatedAssets(portfolio.positions, newSymbol);
  
  if (correlatedCount >= CORRELATION_LIMIT) {
    return {
      passed: false,
      gate: 'Correlation',
      reason: `Already holding ${correlatedCount} correlated assets`
    };
  }
  return { passed: true };
}

/**
 * Gate 12: Coin Cooldown
 * Prevent revenge trading
 */
function checkCooldown(symbol) {
  const cooldownEnd = global.cooldowns[symbol];
  if (cooldownEnd && Date.now() < cooldownEnd) {
    const remaining = Math.ceil((cooldownEnd - Date.now()) / 60000);
    return {
      passed: false,
      gate: 'CoinCooldown',
      reason: `Coin in cooldown for ${remaining} mins`
    };
  }
  return { passed: true };
}

/**
 * Gate 10: Slippage Protection
 */
function checkSlippage(orderBook) {
  // Estimate for standard bullet size ($500 for calc)
  const slippage = calculateSlippage(orderBook, 500); 
  
  if (slippage > 0.005) { // 0.5%
    return {
      passed: false,
      gate: 'Slippage',
      reason: `High slippage estimated (${(slippage*100).toFixed(2)}%)`
    };
  }
  return { passed: true };
}
```
