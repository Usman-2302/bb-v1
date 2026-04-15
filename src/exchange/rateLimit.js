/**
 * @fileoverview Application-level Rate Limiter
 * Tracks API weight usage to prevent IP bans
 */

import { warn } from '../services/LoggerService.js';

class RateLimiter {
    constructor() {
        this.weightUsed = 0;
        this.LIMIT_PER_MIN = 6000; // Binance default limit
        this.resetTime = Date.now() + 60000;
    }

    /**
     * Check if we can make a request
     * @param {number} weight - Cost of the request (e.g. 1, 2, 40)
     */
    async waitForToken(weight) {
        const now = Date.now();

        // Reset counter if minute passed
        if (now > this.resetTime) {
            this.weightUsed = 0;
            this.resetTime = now + 60000;
        }

        // Check limit
        if (this.weightUsed + weight > this.LIMIT_PER_MIN) {
            const waitTime = this.resetTime - now + 1000; // +1s buffer
            warn(`⚠️ Rate Limit Reached! Waiting ${waitTime}ms...`, {
                used: this.weightUsed,
                requested: weight
            });

            await this.sleep(waitTime);

            // Reset for new minute
            this.resetTime = Date.now() + 60000;
            this.weightUsed = 0;
        }

        this.weightUsed += weight;
        return true;
    }

    sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

// Export Singleton
export default new RateLimiter();
