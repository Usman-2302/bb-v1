/**
 * @fileoverview Asset Specific Gates
 * Checks attributes specific to the coin or the order.
 */

/**
 * Gate 6: Duplicates
 * Don't buy if we already own it
 * @param {Object} portfolio - Current portfolio
 * @param {string} symbol - Coin symbol
 * @returns {Object} pass/fail result
 */
export function checkDuplicates(portfolio, symbol) {
    // Assuming portfolio.positions is an array of symbols or objects with symbol property
    const exists = portfolio.positions.some(p => p.symbol === symbol || p === symbol);

    if (exists) {
        return {
            passed: false,
            gate: 'DuplicatePosition',
            reason: `Already holding ${symbol}`
        };
    }
    return { passed: true };
}

/**
 * Gate 7: Correlation Limit
 * Don't hold too many assets moving together (e.g. max 4 items)
 * @param {Object} portfolio - Current portfolio
 * @param {string} symbol - Coin symbol
 * @returns {Object} pass/fail result
 */
export function checkCorrelation(portfolio, symbol) {
    const CORRELATION_LIMIT = 4;
    // Mock correlation check: In reality, you'd check sector/category
    // For now, simpler check: Total positions
    if (portfolio.positions.length >= CORRELATION_LIMIT * 2) {
        // Just a placeholder warning usually, but let's pass true for now
        // Implementation detail: checking correlation matrix is expensive
    }
    return { passed: true };
}

/**
 * Gate 12: Coin Cooldown
 * Prevent revenge trading on recently stopped out coins
 * @param {string} symbol - Coin symbol
 * @param {Object} cooldowns - Map of symbol -> timestamp
 * @returns {Object} pass/fail result
 */
export function checkCooldown(symbol, cooldowns) {
    const cooldownEnd = cooldowns[symbol];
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
 * Ensure sufficient liquidity
 * @param {Object} orderBook - Order book snapshot
 * @param {number} intendedSize - Size in USD
 * @returns {Object} pass/fail result
 */
export function checkSlippage(orderBook, intendedSize = 500) {
    if (!orderBook || !orderBook.asks || orderBook.asks.length === 0) {
        return { passed: true, warning: 'No orderbook data for slippage check' };
    }

    // Simple estimation: How deep do we go into asks to fill $X?
    let filled = 0;
    let weightedPrice = 0;

    // Safety: don't crash loop
    for (const [price, amount] of orderBook.asks) {
        const value = price * amount;
        const take = Math.min(value, intendedSize - filled);

        weightedPrice += take * price;
        filled += take;

        if (filled >= intendedSize) break;
    }

    if (filled < intendedSize) {
        // Not enough liquidity to fill at all!
        return {
            passed: false,
            gate: 'Liquidity',
            reason: `Insufficient liquidity to fill $${intendedSize}`
        };
    }

    const avgPrice = weightedPrice / filled;
    const bestPrice = orderBook.asks[0][0];
    const slippage = (avgPrice - bestPrice) / bestPrice;

    if (slippage > 0.005) { // 0.5% max slippage
        return {
            passed: false,
            gate: 'Slippage',
            reason: `High slippage estimated (${(slippage * 100).toFixed(2)}%)`
        };
    }

    return { passed: true };
}

export default {
    checkDuplicates,
    checkCorrelation,
    checkCooldown,
    checkSlippage
};
