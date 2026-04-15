# Section 5: Exit System Implementation Guide

## Overview
The Exit System separates amateur traders from professionals. We don't just "sell". We use a **4-tier dynamic exit strategy** that adapts to the trade's lifecycle.

## The 4 Tiers
1. **Tier 1: Partial Profit Taking** (Lock in gains early)
2. **Tier 2: Dynamic Trailing Stop** (Let winners run)
3. **Tier 3: Hard Safety Stops** (ATR-based + Time-based)
4. **Tier 4: Emergency Protocols** (Panic buttons & Cooldowns)

## Implementation Order
1. **`01_exit_manager.md`**: The master class that evaluates every open position every 5-30 seconds.
2. **`02_trailing_stops.md`**: The logic for calculating *valid* trailing stop distances based on ATR (not just fixed %).
3. **`03_integration.md`**: Test suite to prove we exit when we say we will.

## File Structure
```
src/
└── strategies/
    ├── ExitManager.js         # Main decision engine
    └── exits/
        ├── TrailingStop.js    # Tier 2 Logic
        ├── HardStops.js       # Tier 3 Logic
        └── Emergency.js       # Tier 4 Logic
```

## Next Step
Start with `01_exit_manager.md` to define the decision tree.
