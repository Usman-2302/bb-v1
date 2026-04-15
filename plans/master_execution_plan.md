# Master Execution Plan: 6-Week Implementation Schedule

This document maps the user's **Development Plan** (Timeline) to the **Detailed Implementation Guides** (Technical Specs). Follow this daily schedule to build the bot systematically.

---

## 📅 Week 1: Foundation (Days 1-7)
**Goal:** Build the skeleton, database connections, and core math.

### Day 1: Project Setup
- [ ] Initialize Node.js project & Git 
- [ ] Install dependencies (`ccxt`, `mongoose`, `winston`) -> *See `plans/README.md`*
- [ ] Create folder structure -> *See `plans/section7_technical/00_overview.md`*

### Day 2: Core Models & Configuration
- [ ] **Config Constants** -> Implement `plans/section1_overview/01_constants.md`
- [ ] **Enums** -> Implement `plans/section1_overview/02_enums.md`
- [ ] **Logging Service** -> Implement `plans/section1_overview/04_logger.md`
- [ ] **Database Schemas** -> Implement `plans/section7_technical/01_database_schemas.md`

### Day 3: Data Providers
- [ ] **WebSocket Manager** -> Implement `plans/section7_technical/02_websocket_manager.md`
- [ ] **Rate Limiter** -> Implement `plans/section7_technical/03_rate_limiter.md`
- [ ] **Error Handling** -> Implement `plans/section1_overview/03_error_handling.md`

### Day 4: Indicators (Math)
- [ ] **Technical Indicators** -> Implement `plans/section3_entry_system/01_indicators.md`
- [ ] **ATR Position Sizing** -> Implement `plans/section2_bullet_system/05_atr_sizing.md`
- [ ] **Fee Calculations** -> Implement `plans/section2_bullet_system/04_fee_calculations.md`

### Day 5-7: State Management
- [ ] **Performance Metrics** -> Implement `plans/section1_overview/05_performance_metrics.md`
- [ ] **Bullet Configuration** -> Implement `plans/section2_bullet_system/01_bullet_config.md`

---

## 📅 Week 2: Entry System (Days 8-14)
**Goal:** Implement the "Brain" (Strategies) and the "Defense" (Safety Gates).

### Day 8-9: Strategies
- [ ] **Entry Strategies** (Bollinger, Momentum, RSI, S/R) -> Implement `plans/section3_entry_system/02_strategies.md`
- [ ] **Scoring Engine** (Confluence) -> Implement `plans/section3_entry_system/03_scoring_engine.md`

### Day 10-12: Safety Gates
- [ ] **Safety Gate Manager** -> Implement `plans/section4_safety_gates/01_gate_manager.md`
- [ ] **Specific Gates** (Heat, Trend, Regimes) -> Implement `plans/section4_safety_gates/02_specific_gates.md`

### Day 13-14: Integration
- [ ] **Entry Integration Tests** -> Run `plans/section3_entry_system/04_integration.md`
- [ ] **Safety Gate Tests** -> Run `plans/section4_safety_gates/03_integration.md`

---

## 📅 Week 3: Exit System & Risk (Days 15-21)
**Goal:** Implement the "Protection" (Exits and Risk Layers).

### Day 15-17: Exit Strategies
- [ ] **Exit Manager** -> Implement `plans/section5_exit_system/01_exit_manager.md`
- [ ] **Trailing Stops & Emergency** -> Implement `plans/section5_exit_system/02_trailing_stops.md`

### Day 18-19: Risk Management
- [ ] **Bullet Manager** -> Implement `plans/section2_bullet_system/02_bullet_manager.md`
- [ ] **Small Account Logic** -> Implement `plans/section2_bullet_system/03_small_account.md`
- [ ] **Risk Manager (11 Layers)** -> Implement `plans/section6_risk_management/01_risk_manager.md`

### Day 20-21: Advanced Risk
- [ ] **Portfolio Heat & Correlation** -> Implement `plans/section6_risk_management/02_portfolio_heat.md`
- [ ] **Exit Integration Tests** -> Run `plans/section5_exit_system/03_integration.md`

---

## 📅 Week 4: Operations & Paper Trading (Days 22-28)
**Goal:** Make it alive.

### Day 22: Automation
- [ ] **Daily Workflow (Cron)** -> Implement `plans/section8_11_operations/01_daily_workflow.md`
- [ ] **Telegram Bot** -> Implement `plans/section8_11_operations/02_telegram_bot.md`

### Day 23-28: Validation
- [ ] **Bullet System Integration** -> Run `plans/section2_bullet_system/06_integration.md`
- [ ] **Paper Trading Mode** -> Configure ENV to 'paper' and run logic.

---

## 📅 Week 5: Backtesting (Days 29-35)
- [ ] Use `src/tools/backtest.js` (to be implemented based on Entry components) to test strategies against downloaded data.

## 📅 Week 6: Production (Days 36-42)
- [ ] VPS Setup
- [ ] PM2 Configuration
- [ ] Real Capital Deployment
