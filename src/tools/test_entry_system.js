
import ScoringEngine from '../engine/ScoringEngine.js';

// Mock Data for "Perfect Trade"
const mockCoin = {
    symbol: 'BTC/USDT',
    price: 50000,
    volume24h: 1000000,
    volumeAvg30d: 400000, // 2.5x volume (High Volume) -> 8+ pts
    volumeAvg7d: 600000,
    priceChange24h: -5,
    prevRsi1h: 30,

    candlesDaily: [
        // Need at least 7 candles for weekly low logic
        [0, 0, 0, 52000, 0, 0], [0, 0, 0, 51000, 0, 0], [0, 0, 0, 49800, 0, 0], // ...
        [0, 0, 0, 50500, 0, 0], [0, 0, 0, 50200, 0, 0], [0, 0, 0, 50000, 0, 0] // Current Low matches Yest Low approx
    ],

    indicators: {
        // Bollinger (Oversold) -> 10 pts
        bollinger: { percentB: 2, bandwidth: 10 },

        // RSI (Oversold + Divergence) -> 12+ pts
        rsi4h: 28,
        rsiDaily: 30,
        rsi1h: 25,
        divergence4h: 'BULLISH',

        // Volume (Handled above)

        // VWAP
        vwap: 50500 // Price below VWAP
    }
};

const mockMarketState = {
    fearGreedIndex: 10, // Extreme Fear -> +10 pts
    regime: 'bull' // Threshold 55
};

async function testEntrySystem() {
    console.log('🧪 Starting Entry System Smoke Test...');

    const engine = new ScoringEngine(mockMarketState);
    const result = await engine.calculateScore(mockCoin);

    console.log(`\nSymbol: ${result.symbol}`);
    console.log(`Total Score: ${result.totalScore}/100`);
    console.log(`Action: ${result.action} (Threshold: ${result.threshold})`);
    console.log('\n--- Breakdown ---');
    console.log(JSON.stringify(result.breakdown, null, 2));
    console.log('\n--- Signals ---');
    result.signals.forEach(s => console.log(`- ${s}`));

    // Validation
    if (result.totalScore > 60 && result.action === 'BUY') {
        console.log('\n✅ Entry System Logic Validated (High Score achieved for High Quality setup)');
    } else {
        console.error(`\n❌ Validation Failed: Expected BUY, got ${result.action} with score ${result.totalScore}`);
    }
}

testEntrySystem();
