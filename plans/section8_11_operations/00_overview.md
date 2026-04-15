# Sections 8-11: Operations & Procedures

## Overview
This section covers how to run the bot day-to-day. It transforms the codebase into a living, breathing operation.

## Key Components
1. **Daily Workflow:** What happens at 00:00 UTC? How often do we scan?
2. **Telegram Bot:** The user interface for monitoring and emergency control.
3. **Performance Reports:** Daily P&L and metrics.
4. **Maintenance:** Backup and recovery.

## Implementation Order
1. **`01_daily_workflow.md`**: Define the cron jobs and loops.
2. **`02_telegram_bot.md`**: Define the commands and alerts.

## File Structure
```
src/
├── workers/
│   ├── scanner.js       # 15m opportunity check
│   ├── monitor.js       # 5s position check
│   └── heartbeat.js     # 1h system health
├── interface/
│   └── telegram.js      # Bot commands
└── procedures/
    └── dailyReset.js    # Midnight tasks
```

## Next Step
Start with `01_daily_workflow.md`.
