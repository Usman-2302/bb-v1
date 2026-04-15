import BacktestEngine from './backtestEngine.js';

async function run() {
    const engine = new BacktestEngine({
        initialCapital: 80,
        startDate: '2024-11-01',
        endDate: '2025-01-01',
        coins: ['BTC/USDT'],
        entryThreshold: 35,
        stopMultiplier: 1.5
    });

    // Override console.log in the engine to see exactly what's happening
    const originalRun = engine.run.bind(engine);
    engine.run = async function () {
        console.log("Starting debug run...");
        const result = await originalRun();
        console.log("Run completed. Result keys:", Object.keys(result));
        return result;
    }

    const res = await engine.run();
    console.log("Total trades:", res.totalTrades);
}

run().catch(console.error);
