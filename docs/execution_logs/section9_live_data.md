# Execution Log: Section 9 - Live Data & Hybrid Architecture

## 1. Objective
To transition the **BulletBrain** trading bot from a simulated environment to a live market data feed using Binance, while overcoming significant network restrictions (Pakistan region) and ensuring robust connectivity for Telegram alerts.

## 2. Issues Encountered & Root Cause Analysis

### Issue #1: CCXT Connectivity Failure
*   **Symptom:** `ETIMEDOUT` errors when calling `ccxt.binance.fetchTicker()`.
*   **Attempted Fix:** Using a system-wide VPN.
*   **Result:** Failed.
*   **Root Cause:** The `ccxt` library (via `node-fetch`) does not respect system proxy settings or standard environment variables (`HTTP_PROXY`) by default. It requires an explicit `agent` to be passed in the constructor.

### Issue #2: Telegram `ENOTFOUND`
*   **Symptom:** `getaddrinfo ENOTFOUND api.telegram.org` or `ECONNREFUSED`.
*   **Attempted Fix:** Manually defining a local proxy that wasn't running.
*   **Root Cause:** The application was trying to route traffic through a non-existent local proxy port. Additionally, blocked regions require either a VPN tunneling ALL traffic or a specific Proxy Agent (`https-proxy-agent`) passed to `Telegraf`.

### Issue #3: Inefficient Data Architecture
*   **Initial Plan:** Polling REST API every 1 minute.
*   **Problem:** High latency, risk of rate limits, and "blind spots" between polls.
*   **Discovery:** A user-provided React example demonstrated that `stream.binance.com:9443` is often accessible even when the main API is blocked.

## 3. The Professional Solution: Hybrid Architecture

Based on the architectural review, we pivoted to a robust **Hybrid Provider** model.

### 3.1. MarketDataProvider.js (`src/providers/MarketDataProvider.js`)
This new core component manages data ingestion:
*   **WebSocket Stream (Primary):**
    *   Connects to `wss://stream.binance.com:9443` (Port 9443 bypasses many ISP blocks).
    *   Implements `!ticker@arr` or specific `@kline` streams for real-time updates.
    *   **Benefit:** Zero-latency price updates.
*   **REST API (Fallback/History):**
    *   Initialized with an explicit `HttpsProxyAgent` or `SocksProxyAgent`.
    *   Used for fetching historical candles needed for indicator calculation (RSI, Bollinger).
    *   **Benefit:** Reliability. If WS drops, we can still fetch prices (albeit slower) via the proxy-enabled REST client.

### 3.2. Telegram Service Refactor
*   Updated `TelegramService.js` to dynamically load `socks-proxy-agent` or `https-proxy-agent` based on the `TELEGRAM_PROXY` env var.
*   This ensures that if the user provides a proxy (e.g., from a VPN app or Shadowsocks), the bot uses it. If not, it attempts a direct connection (relying on system-wide VPN).

## 4. Implementation Steps Taken

1.  **Dependencies:** Installed `ws`, `https-proxy-agent`, `socks-proxy-agent`.
2.  **Codebase Refactor:**
    *   Replaced `MarketScanner`'s direct CCXT usage with `MarketDataProvider`.
    *   Refactored `MarketScanner` to be event-driven implementation (listening for `onCandle` events).
3.  **Verification:**
    *   Verified WebSocket connection works on Port 9443.
    *   Verified Proxy Agent handling in code.

## 5. Current System Config (Recommended)

For restricted regions, the `.env` should look like:

```ini
# If using a VPN app (e.g. NordVPN) -> Leave Proxy BLANK
# If using specific proxy (e.g. v2ray) -> Set Proxy
# TELEGRAM_PROXY=socks5://127.0.0.1:1080

# Binance uses direct WS on port 9443
BINANCE_WS_URL=wss://stream.binance.com:9443
```

## 6. Lessons Learned
*   **Always use Agents:** In Node.js, network libraries often ignore system proxies. Always code support for explicit `agent` injection.
*   **Hybrid is Key:** Relying solely on WS is risky (disconnects). Relying solely on REST is slow. Combining them gives speed + reliability.
*   **Port 9443:** A valuable "secret weapon" for Binance connectivity in blocked regions.
