# Section 4: Safety Gates Implementation Guide

## Overview
The Safety Gates are the "Defense" of the system. Even if the Entry System gives a score of 95/100, if **ONE** safety gate fails, the trade is blocked. This implements the "Survival Before Profits" core philosophy.

## The 12 Safety Gates
1. **EMA Trend Filter** (Hard Gate)
2. **Time of Day** (Liquidity check)
3. **BTC Stability** (Volatility check)
4. **Portfolio Heat** (Max risk check)
5. **Bullet Availability** (Resource check)
6. **No Duplicates** (Diversification check)
7. **Correlation Limit** (Cluster risk check)
8. **Market Regime** (Environment check)
9. **Event Risk** (News check)
10. **Slippage** (Execution check)
11. **Daily Loss Limit** (Circuit breaker)
12. **Coin Cooldown** (Revenge trading check)

## Implementation Order
1. **`01_gate_manager.md`**: Master class that orchestrates the checks.
2. **`02_specific_gates.md`**: Logic for complex gates like Correlation and Heat.
3. **`03_integration.md`**: Testing harness to verify gates block bad trades.

## File Structure
```
src/
└── risk/
    ├── SafetyGateManager.js   # Main orchestrator
    └── gates/
        ├── trendGate.js       # EMA check
        ├── capitalGates.js    # Heat, Bullets, Daily Loss
        ├── marketGates.js     # BTC, Time, Events
        └── assetGates.js      # Cooldown, Correlation, Slippage
```

## Next Step
Start with `01_gate_manager.md` to define the structure.
