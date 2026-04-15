# Section 6: Risk Management Implementation Guide

## Overview
BulletBrain uses a **Defense in Depth** approach with 11 independent layers of protection. This ensures that even if one layer fails (e.g., stop loss didn't trigger), another layer (e.g., portfolio heat cap) prevents catastrophe.

## The 11 Layers of Protection
1. **Position Level:** ATR-Based Stop Loss
2. **Portfolio Level:** Max Heat (8%)
3. **Correlation:** Asset Clumping
4. **Drawdown:** Circuit Breakers
5. **Daily Cap:** Max Loss Limit
6. **Revenge Trading:** Coin Cooldown
7. **Time Risk:** Trading Hours
8. **Event Risk:** News Filter
9. **Exchange Min:** Small Account Protection
10. **Fee Aware:** Minimum Profit Targets
11. **Concurrent Cap:** Regime-based position limits

## Implementation Order
1. **`01_risk_manager.md`**: The master orchestrator that integrates all layers.
2. **`02_portfolio_heat.md`**: Detailed calculation logic for heat and correlation.

## File Structure
```
src/
└── risk/
    ├── RiskManager.js         # Master class
    ├── HeatManager.js         # Layer 2 & 3
    ├── DrawdownManager.js     # Layer 4 & 5
    └── CooldownManager.js     # Layer 6
```

## Next Step
Start with `01_risk_manager.md` to see the big picture.
