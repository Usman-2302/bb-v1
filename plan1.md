# BulletBrain v2.1 — Institutional Edge Master Plan
# Base Plan + Gemini v1 Critical Updates + Gemini v2.1 Institutional Addendum
# Status: Living Document (v2.1 — Subject to Refinement)

---

## Version History

| Version | Date | Changes |
|---|---|---|
| v1.0 | 2026-04-11 | Base plan + Gemini v1 critical updates (fee fix, subjectivity fix, pipeline fix, realistic targets) |
| v2.1 | 2026-04-11 | Gemini institutional addendum: OI/Liquidation filter, structural targets (DOL), killzones, RVOL normalization, Worker Thread architecture, Redis caching layer |

---

## What Changed From v2.0 & Why

| Gemini v2.1 Critique | v2.0 Issue | Fix Applied |
|---|---|---|
| Missing OI/Liquidation fuel | LSR relied on price + volume only (volume can be spoofed) | Strategy 1 upgraded to LSO — requires OI flush confirmation |
| Arbitrary target math | FVG target = FVG height × 1.0 (not structural) | ALL strategy targets now use Draw on Liquidity (DOL) — next opposing liquidity pool |
| No time-of-day awareness | Bot treated all 24H candles equally | Gate T (Temporal/Killzone) added — stricter gates outside London/NY sessions |
| Naive RVOL formula | 20-period SMA skewed by volume spikes | Time-of-day normalized RVOL formula implemented |
| Node.js single-thread bottleneck | Main event loop handling all WebSocket streams | Worker Thread architecture + Redis caching layer added |

---

## Core Philosophy (Unchanged)

```
OLD BOT: "Find oversold coins and hope they bounce"
NEW BOT: "Find where smart money absorbed retail liquidations, enter with them"
```

The market is a liquidity extraction machine. Retail traders cluster stops
at obvious levels. Institutions sweep those stops, force liquidations to fill
their own large orders, then reverse hard. The bot detects the sweep,
confirms the liquidation via OI flush, and enters WITH the institution.

The key upgrade in v2.1: we no longer just see the wick (price evidence).
We now confirm the liquidation happened (OI evidence). Two independent
data sources confirming the same event = much higher probability setup.

---

## The Realistic Edge Framework (Unchanged from v2.0)

```
Win Rate:       38-45%
Avg R:R:        1.8:1 to 2.2:1
Profit Factor:  1.6 to 2.2
Monthly Return: 3-8%
Annual Return:  40-80% (good year) / 15-30% (bad year)
Max Drawdown:   <15%
Trades/Month:   15-30 (quality over quantity)
```

The math:
  40% WR × 2.0:1 RR = +0.2 expectancy per trade
  25 trades/month × 1% risk = 5% monthly (compounded ~80% annual)

---

---

## Strategy Architecture (5 Strategies)

### Strategy 1: Liquidity Sweep + OI Flush (LSO) [UPGRADED from LSR]
**Timeframe:** 15m setup, 1H context
**Type:** High-probability reversal after confirmed institutional absorption
**v2.1 Change:** OI flush confirmation added. Volume alone can be spoofed.
Forced liquidations (OI drop) cannot be faked — they are on-chain/exchange events.

**Data Required:**
```
- Binance Futures WebSocket: <symbol>@openInterest (or markPrice stream)
- aggTrades WebSocket: for CVD confirmation
- 15m kline stream: for price structure
```

**Mathematical Definition:**

```
Step 1 — Identify Equal Highs/Lows (Liquidity Pool):
  equalLows = true IF:
    abs(low[i] - low[j]) / low[i] < 0.003   (within 0.3%)
    where i and j are swing lows within last 50 candles on 1H
    AND at least 5 candles separate them
    (These are where retail stop-loss orders cluster)

Step 2 — Detect Sweep + OI Flush (v2.1 UPGRADE):
  sweep = true IF:
    current 15m candle low < equalLows level
    AND current 15m candle CLOSES ABOVE equalLows level
    (wick below, body above = manipulation candle)

  oiFlush = true IF:
    OI at candle close < OI at candle open by >= 1.5%
    (Retail longs were forcibly liquidated — this is the fuel)

  REJECT if sweep == true but oiFlush == false
  (Price swept the level but no liquidations = low probability, likely fake)

Step 3 — CVD Confirmation (order flow agrees):
  CVD_candle must be POSITIVE during the sweep candle
  (Smart money was net buying while retail was being liquidated)
  This confirms institutional absorption of the liquidations

Step 4 — Reversal Confirmation:
  Next 15m candle closes ABOVE the sweep candle close
  AND RVOL of sweep candle > 1.5× time-normalized average (see RVOL section)
  AND sweep candle body/wick ratio < 0.4 (mostly wick = rejection)

Step 5 — Entry:
  Entry = LIMIT order at 50% of sweep candle body (not close)
  stop  = sweep candle low - (0.1 × ATR14_15m)
  target = Draw on Liquidity (DOL) — see Structural Targeting section

REJECT if R:R < 1.8 after DOL target calculation
REJECT if oiFlush == false
REJECT if outside Killzone AND RVOL < 2.5× (Gate T — see below)
```

**Why OI matters:**
When price sweeps equal lows, two things can happen:
  A) Price sweeps, OI drops → retail longs liquidated → real fuel → HIGH probability reversal
  B) Price sweeps, OI flat  → no liquidations → likely just noise or continuation → SKIP

**Realistic targets:** 48-55% WR (up from 42-48% in v2.0 due to OI filter), 2.0:1 avg RR

---

### Strategy 2: Order Block Entry (OB) [Unchanged from v2.0]
**Timeframe:** 1H order block, 15m entry confirmation
**Type:** Trend continuation at institutional level

**Mathematical Definition:**

```
Step 1 — Identify Valid Order Block:
  A bullish OB = LAST bearish candle (close < open) before:
    - Next candle moves UP >= 1.5× ATR14_1H
    - AND next candle volume > 2.0× 20-period time-normalized RVOL
    (Quantified: 1.5x ATR displacement + 2x RVOL — not subjective)

  OB zone = [low of OB candle, high of OB candle]
  OB VALID for 48 candles. INVALIDATED if price closes below OB low.

Step 2 — HTF Trend Filter (hard gate):
  1H EMA21 pointing UP for bullish OB entries
  Price above 4H EMA50
  (No counter-trend OB entries)

Step 3 — Entry Trigger:
  Price returns to OB zone from above
  15m candle closes INSIDE OB zone
  15m RSI(14) < 55 (not overbought on entry TF)
  Entry = LIMIT order at OB high (top of zone)

Step 4 — Stop & Target:
  stop   = OB low - (0.1 × ATR14_1H)
  target = Draw on Liquidity (DOL) — see Structural Targeting section

REJECT if OB older than 48 candles
REJECT if R:R < 1.8 after DOL calculation
REJECT if outside Killzone AND RVOL < 2.5×
```

**Realistic targets:** 48-55% WR, 1.9:1 avg RR

---

### Strategy 3: Fair Value Gap (FVG) Fill [TARGET LOGIC UPGRADED]
**Timeframe:** 1H FVG detection, 15m entry
**Type:** Imbalance reversion
**v2.1 Change:** Target is no longer FVG height × 1.0 (arbitrary math).
Target is now the next opposing Draw on Liquidity (structural reality).

**Mathematical Definition:**

```
Step 1 — Detect FVG:
  Bullish FVG:
    candle[i-1].high < candle[i+1].low
    AND candle[i] body > 1.2× ATR14_1H
    AND candle[i] volume > 1.8× time-normalized RVOL

  FVG zone = [candle[i-1].high, candle[i+1].low]
  FVG VALID for 72 candles. INVALIDATED if price closes below FVG low.

Step 2 — Fill Detection:
  Price enters FVG zone from above (for bullish FVG)
  15m candle closes inside FVG zone

Step 3 — Entry:
  Entry = LIMIT order at 50% of FVG zone (midpoint)
  stop  = FVG low - (0.1 × ATR14_1H)
  target = Draw on Liquidity (DOL) — NOT FVG height math

Step 4 — Partial Fill Rule:
  If FVG 50% filled and price reverses → still valid entry
  Full fill (price closes above FVG high) → FVG consumed, remove it

REJECT if FVG height < 0.3% of price (noise)
REJECT if R:R < 1.8 after DOL calculation
REJECT if outside Killzone AND RVOL < 2.5×
```

**Realistic targets:** 50-58% WR, 1.8:1 avg RR

---

### Strategy 4: CVD Divergence Entry [Unchanged from v2.0]
**Timeframe:** 15m
**Type:** Order flow divergence

**Mathematical Definition:**

```
Step 1 — Build CVD (Worker Thread 1 — see Architecture):
  aggTrades WebSocket per symbol
  if trade.isBuyerMaker == false → cvd += qty  (aggressive BUY)
  if trade.isBuyerMaker == true  → cvd -= qty  (aggressive SELL)
  CVD_candle = net delta for each 15m candle
  CVD_cumulative = rolling sum of last 20 CVD candles

Step 2 — Detect Divergence:
  Bullish: price[i] < price[i-3] AND CVD[i] > CVD[i-3]
  (Price lower low, CVD higher low = buyers absorbing selling)

Step 3 — Confirmation:
  15m candle closes in reversal direction
  RVOL of confirmation candle > 1.3× time-normalized average
  Price is at a known structural level (OB, FVG, or swing high/low)

Step 4 — Entry:
  Entry = LIMIT order at close of confirmation candle
  stop  = recent swing extreme + (0.1 × ATR14_15m)
  target = Draw on Liquidity (DOL)

REJECT if R:R < 1.8
REJECT if outside Killzone AND RVOL < 2.5×
```

**Realistic targets:** 40-48% WR, 2.0:1 avg RR

---

### Strategy 5: Volume Profile Breakout (VPB) [Unchanged from v2.0]
**Timeframe:** 4H structure, 1H entry
**Type:** Trend initiation

**Mathematical Definition:**

```
Step 1 — Build Volume Profile:
  Last 24H of 15m candles, 50 price buckets
  HVN = bucket volume > 1.5× median bucket volume
  LVN = bucket volume < 0.5× median bucket volume
  POC = highest volume bucket

Step 2 — Detect Breakout:
  Price closes ABOVE HVN on 1H
  AND breakout candle volume > 2.0× time-normalized RVOL
  AND price was below HVN for >= 3 candles before breakout

Step 3 — Retest Entry (preferred):
  Wait for pullback to HVN
  15m candle closes above HVN on retest
  Entry = LIMIT order at HVN level

Step 4 — Aggressive Entry (no retest within 3 candles):
  Enter on breakout candle close
  Wider stop: HVN - (0.5 × ATR14_1H)

Step 5 — Target:
  Draw on Liquidity (DOL) — next HVN or equal highs cluster above

REJECT if R:R < 1.8
REJECT if outside Killzone AND RVOL < 2.5×
```

**Realistic targets:** 45-52% WR, 2.1:1 avg RR

---

---

## Structural Targeting: Draw on Liquidity (DOL) [v2.1 NEW]

This replaces ALL arbitrary target math across every strategy.
The market moves from one liquidity pool to the next. Targets must
reflect where the next pool of trapped traders exists.

```
DEFINITION — Draw on Liquidity (DOL):
  The nearest opposing unmitigated liquidity pool in the direction of trade.

FOR LONG TRADES, scan 1H/4H arrays for the nearest of:
  1. Unmitigated Bearish Order Block above entry
     (A bearish OB that price has not yet returned to)
  2. Cluster of Equal Highs above entry
     (Where retail shorts have stop-losses = fuel for upward move)
  3. Unfilled Bearish FVG above entry
     (Imbalance that market will attempt to fill)

  DOL = whichever of the above is CLOSEST above entry price

FOR SHORT TRADES, scan for nearest of:
  1. Unmitigated Bullish Order Block below entry
  2. Cluster of Equal Lows below entry
  3. Unfilled Bullish FVG below entry

  DOL = whichever is CLOSEST below entry price

R:R VALIDATION:
  reward = abs(DOL_price - entry_price)
  risk   = abs(entry_price - stop_price)
  RR     = reward / risk
  IF RR < 1.8 → REJECT SETUP
  (The structure does not offer enough reward for the risk taken)

IMPORTANT: If no DOL exists within a reasonable range (3× risk distance),
  the setup is rejected. Do not invent targets.
```

**Why this matters:**
The old FVG target `FVG high + (FVG height × 1.0)` is a mathematical
offset that has no relationship to where the market actually wants to go.
The market moves to liquidity. If there's no liquidity pool above your
entry, there's no reason for price to go there. DOL targeting aligns
the bot's exits with actual market mechanics.

---

## RVOL: Time-of-Day Normalized Formula [v2.1 NEW]

**The Problem with Simple 20-Period SMA:**
A 20-period SMA of volume gets heavily skewed by single volume spikes.
More importantly, volume at 3:00 AM UTC is structurally lower than
volume at 9:00 AM EST. Comparing them with the same average is wrong.

**The Fix: Time-Normalized RVOL**

```
RVOL_normalized = V_current / SMA(V_same_time_of_day, last_n_days)

Implementation:
  For each 15m candle at time T:
    Collect the volume of the same 15m slot (e.g., 09:15-09:30 EST)
    from the last 20 trading days
    Calculate SMA of those 20 same-time volumes
    RVOL = current_volume / that_SMA

  Example:
    Current candle: 09:15 EST, volume = 5000 BTC
    Last 20 days at 09:15 EST avg volume = 2000 BTC
    RVOL = 5000 / 2000 = 2.5x  ← TRUE anomaly

  vs naive SMA:
    20-period SMA includes 3AM candles (low volume)
    Inflates the ratio artificially during active sessions
    Deflates it during quiet sessions

Storage:
  Maintain a rolling 20-day volume history per time slot per symbol
  Update daily. Store in Redis (fast lookup, not MongoDB)
  Key format: "rvol:{symbol}:{HH:MM}" → array of last 20 volumes
```

**Gate 3 updated to use time-normalized RVOL:**
```
GATE 3 (Volume Confirmation):
  Signal candle RVOL_normalized > 1.5× during Killzone
  Signal candle RVOL_normalized > 2.5× outside Killzone
```

---

## Gate T: Temporal Liquidity (Killzones) [v2.1 NEW]

Institutional algorithms run on schedules. The bot must respect this.

```
KILLZONE DEFINITIONS (all times EST):

  London Open Killzone:   02:00 — 05:00 EST
    Characteristic: Initial manipulation / fakeout
    Best strategies: LSO (sweep detection), FVG fills
    Volume threshold: standard 1.5× RVOL

  New York Open Killzone: 08:30 — 11:30 EST
    Characteristic: Real expansion, highest probability
    Best strategies: ALL strategies valid
    Volume threshold: standard 1.5× RVOL
    Note: 08:30 EST = US economic data releases → highest volatility

  New York PM Session:    13:00 — 15:00 EST
    Characteristic: Secondary expansion, lower probability
    Best strategies: OB entries, VPB breakouts only
    Volume threshold: 1.8× RVOL (slightly stricter)

  Asian Session:          20:00 — 01:00 EST
    Characteristic: Consolidation, range-bound, low volume
    Best strategies: NONE preferred
    Volume threshold: 2.5× RVOL (exceptional setups only)
    Note: Most setups here are noise. Skip unless RVOL is extreme.

GATE T RULE:
  IF current_time is inside London or NY Open Killzone:
    → Standard gates apply (RVOL > 1.5×)
  IF current_time is in NY PM Session:
    → RVOL threshold raised to 1.8×
  IF current_time is in Asian Session:
    → RVOL threshold raised to 2.5×
    → LSO strategy only (highest probability setup required)
    → All other strategies BLOCKED during Asian session

IMPLEMENTATION NOTE:
  Store killzone schedule in config
  Check current UTC time against schedule on every signal evaluation
  Convert UTC to EST: UTC - 5 hours (UTC - 4 during daylight saving)
```

**Why killzones matter:**
A perfect FVG setup at 3:00 AM EST has maybe 30% probability of filling.
The same FVG setup at 9:30 AM EST has 65%+ probability. The structure
is identical. The time is the difference. Algorithms are scheduled.
London creates the trap. New York springs it. Asian session is the setup phase.

---

## Data Pipeline Architecture [v2.1 UPGRADED — Worker Threads + Redis]

### The Node.js Single-Thread Problem
```
Node.js runs on a single event loop thread.
Parsing 10 high-frequency WebSocket streams simultaneously:
  - 5 coins × aggTrades (tick-level data)
  - 5 coins × OI/markPrice stream
  - 5 coins × kline streams
  = 15 concurrent WebSocket streams on one thread

Result: Event loop lag → delayed limit order placement
        A 200ms delay on a limit order = wrong fill price
        This is not acceptable for precision execution.
```

### The Fix: Worker Thread Architecture + Redis

```
PROCESS ARCHITECTURE:

├── Main Process (Bot Engine)
│   ├── Strategy Logic (reads from Redis, not raw streams)
│   ├── Quality Gates (all 7 gates including Gate T)
│   ├── DOL Calculator (reads structure arrays from Redis)
│   ├── Order Execution (CCXT — limit/stop-limit orders)
│   ├── Position Monitor (checks open trades every 15m close)
│   └── Telegram Alerts + MongoDB trade logging
│
├── Worker Thread 1: CVD Engine
│   ├── Subscribes to aggTrades WebSocket (5 coins)
│   ├── Calculates CVD per 15m candle in real-time
│   ├── Writes CVD_candle and CVD_cumulative to Redis
│   └── Emits 'cvd_update' event to Main on each 15m close
│
├── Worker Thread 2: OI Monitor
│   ├── Subscribes to Binance Futures markPrice/OI stream
│   ├── Tracks OI per symbol, calculates % change per candle
│   ├── Writes OI_delta to Redis
│   └── Emits 'oi_flush' event to Main when OI drops >= 1.5%
│
├── Worker Thread 3: Kline Manager
│   ├── Subscribes to kline streams (15m, 1H, 4H) for all coins
│   ├── Maintains in-memory OHLCV arrays (last 500 candles each TF)
│   ├── Calculates indicators on each candle close:
│   │   EMA8, EMA21, EMA50, EMA200, ATR14, Bollinger (for context)
│   ├── Writes indicator snapshots to Redis
│   └── Emits 'candle_close' event to Main on each 15m/1H close
│
└── Redis Caching Layer
    ├── CVD data:        "cvd:{symbol}:15m" → last 20 candle deltas
    ├── OI data:         "oi:{symbol}" → current OI + % change
    ├── Indicators:      "ind:{symbol}:{tf}" → latest indicator values
    ├── RVOL history:    "rvol:{symbol}:{HH:MM}" → 20-day volume array
    ├── Structure:       "structure:{symbol}" → OBs, FVGs, swing H/L
    └── Trade state:     "trades:open" → active positions (fast lookup)

    MongoDB is used ONLY for:
    ├── Closed trade history (permanent record)
    ├── Daily/weekly performance metrics
    └── Historical OHLCV (loaded at startup, not queried in real-time)
```

### Why Redis, Not MongoDB for Real-Time Data
```
MongoDB write latency:  5-50ms (disk I/O)
Redis write latency:    <1ms (in-memory)

For tick-level CVD and OI data, MongoDB is too slow.
Redis handles 100,000+ operations/second.
The bot reads indicator data on every 15m candle close.
At 5 coins × 3 timeframes = 15 reads per candle close.
Redis handles this in <5ms total. MongoDB would take 75-750ms.
```

### Updated Dependencies
```
ADD to package.json:
  "ioredis": "^5.x"          → Redis client for Node.js
  "worker_threads": built-in  → Node.js native, no install needed

Redis setup:
  Local Redis instance on VPS (same machine as bot)
  No network latency — Unix socket connection
  Redis persistence: RDB snapshot every 5 minutes
  (If bot crashes, Redis state recovers within 5 minutes of data)
```

---

## Quality Gate System [v2.1 UPDATED — Gate T Added]

```
ALL 7 gates must pass. ONE failure = no trade.

GATE 1: HTF Trend Alignment (HARD)
  LONG: 4H EMA200 pointing up AND price above 4H EMA50
  SHORT: 4H EMA200 pointing down AND price below 4H EMA50

GATE 2: Setup Validity (HARD)
  One of 5 strategies produces valid signal (fresh, within 2 candles)

GATE 3: RVOL Confirmation (HARD — v2.1 time-normalized)
  Inside Killzone:  RVOL_normalized > 1.5×
  NY PM Session:    RVOL_normalized > 1.8×
  Asian Session:    RVOL_normalized > 2.5×

GATE 4: R:R Minimum via DOL (HARD — v2.1 structural targets)
  DOL target identified (not arbitrary math)
  Calculated R:R >= 1.8:1
  Stop at logical structural level

GATE 5: Portfolio State (HARD)
  Max 3 concurrent open trades
  No two trades in same coin (no BTC + ETH simultaneously)
  Daily loss < 3% → pause 24H

GATE 6: Execution Feasibility (HARD)
  Spread < 0.05%
  ATR_15m > 0.3% of price

GATE 7 (NEW): OI Confirmation for LSO Strategy (HARD)
  For Strategy 1 (LSO) ONLY:
  OI_delta < -1.5% on sweep candle
  CVD_candle positive during sweep
  (Confirms liquidations occurred — not just a price wick)

GATE T (NEW): Temporal Liquidity / Killzone (HARD)
  London Open (02:00-05:00 EST): Standard gates
  NY Open (08:30-11:30 EST):     Standard gates (highest priority)
  NY PM (13:00-15:00 EST):       RVOL threshold raised to 1.8×
  Asian Session (20:00-01:00 EST): RVOL threshold 2.5×, LSO only
```

---

## Exit System [v2.1 — DOL Targets Replace Arbitrary Math]

```
ENTRY FILL:
  Limit order at calculated entry level
  Cancel if not filled within 2 × 15m candles (30 min)

STOP LOSS:
  STOP-LIMIT order placed immediately after fill
  Level: structural (OB low, FVG low, sweep wick extreme)
  NOT a fixed percentage

TAKE PROFIT — 3-Stage (targets now DOL-based):
  TP1 (40% of position): At 1:1 R:R
       → Secures partial profit, stop moves to breakeven
  TP2 (40% of position): At DOL target (the identified liquidity pool)
       → Core profit at structural reality
  TP3 (20% of position): Trail using 1H structure
       → Move stop to each new 1H swing low (for longs)
       → Let this portion run to the next DOL beyond TP2

BREAKEVEN RULE:
  After TP1 fills → move stop to entry price immediately
  Trade is now risk-free on remaining 60%

TRAILING (TP3 only):
  Trail stop = most recent 1H swing low (for longs)
  Update on each 1H candle close
  NOT percentage-based

EMERGENCY EXIT:
  BTC drops >1.5% in single 15m candle → close ALL positions at market
  Only case where market orders are used
  OI spikes >3% in 5 minutes → same emergency protocol
```

---

## Execution Model (Unchanged from v2.0 — Limit Orders Only)

```
ALL entries:  LIMIT orders (maker fee)
ALL stops:    STOP-LIMIT orders
Emergency:    Market order (BTC crash only)

Binance Spot maker fee:    0.075% (0.05% with BNB)
Binance Futures maker fee: 0.02%

Round trip (limit in, limit out): 0.04-0.15% vs 0.1-0.2% taker
Fee saving: 25-60% reduction vs market orders

Flow:
  1. Signal detected on 15m/1H candle close
  2. DOL target calculated, R:R validated
  3. Gate T checked (is this a killzone?)
  4. All 7 gates evaluated
  5. LIMIT order placed at entry level
  6. If filled: STOP-LIMIT placed immediately
  7. TP1/TP2 limit orders placed
  8. TP3 trailing managed on each 1H close
```

---

## Multi-Timeframe Architecture (Unchanged from v2.0)

```
CONTEXT LAYER (loaded at startup, updated every 4H via Worker 3):
├── Weekly  → Macro trend, major S/R
├── Daily   → Daily FVGs, daily OBs, daily swing H/L
└── 4H      → Swing structure, 4H OBs, 4H FVGs, Volume Profile

SETUP LAYER (updated every 1H close via Worker 3):
├── 1H      → OB identification, FVG detection, liquidity pool mapping
└── 1H CVD  → Hourly CVD divergence (from Worker 1)

ENTRY LAYER (updated every 15m close):
├── 15m     → Entry confirmation, sweep detection, CVD confirmation
└── 15m OI  → OI flush detection (from Worker 2)

EXECUTION:
└── Limit orders at pre-calculated levels (no 1m/5m scanning)
```

---

## Indicator Stack (Updated)

### KEEP:
```
ATR(14) on 1H and 15m  → Stop sizing, OB/FVG quantification
EMA(200) on 4H         → Hard trend filter
EMA(50) on 1H/4H       → Trend context
```

### REMOVE:
```
Bollinger Bands        → Replaced by FVG + OB structure
RSI oversold           → Replaced by CVD divergence
Yesterday's low        → Replaced by DOL structural targeting
Weekly low             → Same
Volume/30d ratio       → Replaced by time-normalized RVOL
```

### ADD:
```
EMA(8) on 15m          → Short-term momentum
EMA(21) on 1H          → Trend direction for OB filter
VWAP (daily reset)     → Institutional reference price
VWAP Bands (±1σ)       → Deviation from fair value
Volume Profile (24H)   → HVN/LVN/POC for VPB strategy
CVD (15m rolling)      → Net order flow (Worker Thread 1)
OI delta (per candle)  → Liquidation detection (Worker Thread 2)
Time-normalized RVOL   → True volume anomaly detection
Swing H/L detector     → Algorithmic structure mapping
```

---

## Coin Universe (Unchanged from v2.0)

```
TIER 1 (always active, full pipeline — 5 coins):
  BTC/USDT, ETH/USDT, SOL/USDT, BNB/USDT, XRP/USDT

TIER 2 (active when <2 open trades):
  DOGE/USDT, AVAX/USDT, ADA/USDT, LINK/USDT, MATIC/USDT

TIER 3 (weekly review, top 5 by 7D volume):
  Dynamic — swap any Tier 2 coin below $200M 24H volume

NEVER TRADE:
  <$100M 24H volume, <6 months old, stablecoins, leveraged tokens
```

---

## Risk Management (Unchanged from v2.0)

```
POSITION SIZING:
  Risk per trade = 1% of capital
  Size = risk_amount / (entry - stop)

PORTFOLIO HEAT:
  Max 3 concurrent trades
  Max total risk: 3% of capital
  No BTC + ETH simultaneously (>0.85 correlation)

DAILY LIMITS:
  Daily loss > 3%  → pause 24H
  Weekly loss > 8% → pause 72H
  Drawdown > 15%   → stop bot, manual review

REGIME FILTER:
  4H ATR% > 5% → reduce position size 50%
  4H ATR% < 0.3% → skip (dead market)
```

---

## Backtesting Plan (Updated for v2.1)

### Data Requirements
```
Download for top 10 coins:
  15m candles → 2 years
  1H candles  → 3 years
  4H candles  → 3 years (partially have)
  Daily       → 3 years (partially have)

OI data for backtesting:
  Binance Futures historical OI available via REST:
  GET /fapi/v1/openInterest  (current)
  GET /futures/data/openInterestHist (historical, 5m/15m/1H intervals)
  Download and store alongside OHLCV data

CVD approximation for backtesting:
  buyVolume  ≈ volume × (close - low) / (high - low)
  sellVolume ≈ volume × (high - close) / (high - low)
  delta = buyVolume - sellVolume
  (Approximation only — live CVD from aggTrades is more accurate)

Killzone backtesting:
  Tag each candle with its session (London/NY/Asian)
  Run backtest with and without killzone filter
  Measure win rate improvement from killzone filter
```

### Backtest Phases
```
Phase 1: Each strategy in isolation, with killzone filter ON and OFF
         Measure WR improvement from killzone filter
         Accept if: PF > 1.4, max DD < 10%

Phase 2: Add OI filter to Strategy 1 (LSO)
         Compare LSR (no OI) vs LSO (with OI) win rates
         Expected: 5-10% WR improvement from OI filter

Phase 3: Full system with all 7 gates + Gate T
         Target: PF > 1.6, annual return > 40%, max DD < 15%

Phase 4: Walk-forward validation
         Train: 2022-2024, Test: 2025
         Degradation > 30% → strategy needs revision
```

---

## Implementation Phases (Updated for v2.1)

### Phase 1: Data Infrastructure (Week 1-2)
- Redis setup (local instance on VPS)
- Worker Thread 1: aggTrades WebSocket → CVD synthesis
- Worker Thread 2: OI/markPrice WebSocket → OI delta tracking
- Worker Thread 3: kline WebSocket (15m, 1H, 4H) → indicator calculation
- Historical data downloader (15m, 1H, OI history for top 10 coins)
- Time-normalized RVOL calculator (20-day rolling per time slot)
- Volume Profile calculator (24H rolling, 4H update)
- Swing High/Low detector (algorithmic)

### Phase 2: Strategy Engine (Week 2-3)
- Liquidity pool mapper (equal highs/lows, 0.3% tolerance)
- LSO detector (sweep + OI flush + CVD confirmation)
- Order Block identifier (1.5x ATR + 2x RVOL quantification)
- FVG scanner (1.2x ATR body + 1.8x RVOL)
- CVD divergence detector
- Volume Profile breakout detector
- DOL calculator (scans for nearest opposing liquidity pool)

### Phase 3: Quality Gate System (Week 3)
- HTF trend classifier (EMA-based, 4H/Daily)
- Gate T: Killzone scheduler (London/NY/Asian session detection)
- Time-normalized RVOL gate
- DOL-based R:R calculator
- OI confirmation gate (Gate 7 for LSO)
- Portfolio state checker
- Execution feasibility checker

### Phase 4: Execution Engine (Week 4)
- Limit order placement (post-only flag)
- Stop-limit order management
- 3-stage TP system (40/40/20, DOL-based targets)
- Breakeven stop management (after TP1)
- 1H structure trailing (TP3 portion)
- Emergency exit (BTC -1.5% in 15m OR OI spike >3%)
- Order fill monitoring

### Phase 5: Backtesting (Week 5)
- Download 15m/1H data + OI history
- Backtest each strategy with/without killzone filter
- Compare LSR vs LSO (OI filter impact)
- Full system backtest
- Walk-forward validation

### Phase 6: Paper Trading (Week 6-7)
- Full system in paper mode, minimum 3 weeks
- Validate killzone filter in live market
- Validate OI flush detection accuracy
- Validate DOL target hit rate
- Only go live after paper results match backtest within 20%

---

## Open Questions (Updated)

1. Spot vs Futures: OI data and lower fees favor Futures. But margin
   management adds complexity. Recommendation: Start with Spot for
   simplicity, migrate to Futures after system is validated.
   OI data from Futures can still be used as a signal even when
   trading Spot (cross-market signal).

2. OI data availability: Binance Futures OI history is available but
   limited to 30 days at 5m resolution. For backtesting, use 1H OI
   history (available longer). Validate that 1H OI flush detection
   is sufficient for the LSO strategy.

3. Short selling: Long-only for v1. Add shorts after long-only validated.
   Short setups are mirror images of long setups (bearish OBs, bearish
   FVGs, equal highs sweeps). Architecture already supports it.

4. Funding rate (Futures): High positive funding = longs pay shorts 8H.
   Add funding rate check to Gate 5 (Portfolio State):
   If funding > 0.1% per 8H → reduce position size by 30%

5. Redis persistence: If VPS crashes, Redis state is lost (up to 5 min
   of CVD/OI data). Open trades are in MongoDB (safe). CVD/OI will
   rebuild from WebSocket within one 15m candle. Acceptable risk.

6. Killzone timezone handling: Daylight saving time shifts EST by 1 hour.
   Store killzones in UTC and convert. Update UTC offsets in March/November.

---

## What Is Kept From Original BulletBrain

```
KEEP:
  MongoDB trade persistence    → Permanent trade history
  Telegram alerts              → Monitoring
  Winston logging              → Audit trail
  Node.js + CCXT stack         → No need to change
  Daily loss limits            → Good risk management
  Cooldown after stop loss     → Prevents revenge trading
  Paper trading mode           → Safe testing

REPLACE:
  4H-only data          → Multi-TF Worker Thread pipeline
  100-point scoring     → 7-gate Quality Gate system
  Market order entry    → Limit order execution only
  % based stops         → Structure-based stops (OB/FVG/sweep)
  Fixed bullet sizes    → ATR-based position sizing via DOL
  5 coins only          → Tiered 10-15 coin universe
  Mean reversion bias   → Liquidity hunting + OI confirmation
  Single-thread data    → Worker Thread + Redis architecture
  Naive RVOL (SMA)      → Time-of-day normalized RVOL
  Arbitrary targets     → Draw on Liquidity (DOL) targeting
```

---

*This is a living document. Every backtest result, paper trade finding,
and live market observation should trigger a review of the relevant section.*
