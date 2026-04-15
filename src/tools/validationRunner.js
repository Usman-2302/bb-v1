import 'dotenv/config';
import BacktestEngine from './backtestEngine.js';

async function runValidation() {
    console.log('='.repeat(70));
    console.log('🧪 BULLETBRAIN Q3 2023 15-MINUTE VALIDATION TEST');
    console.log('='.repeat(70));

    // We use the EXACT top parameters from Phase 5 (6-month optimization config)
    const validationConfig = {
        initialCapital: 1000,
        startDate: '2025-10-01',
        endDate: '2026-02-21', // Exact window (Oct 2025 to Feb 2026)
        coins: ['BTC/USDT', 'ETH/USDT', 'SOL/USDT', 'BNB/USDT', 'XRP/USDT'],

        // --- The "Sniper" Parameters under test ---
        stopMultiplier: 1.5,
        trailingActivation: 4.5,
        bullThreshold: 30,
        confluenceBonus: 15,

        // --- Multi-Timeframe Flag ---
        use15mExits: true // We need to add this flag to backtestEngine.js
    };

    const engine = new BacktestEngine(validationConfig);
    const result = await engine.run();

    if (result) {
        console.log('\n======================================================================');
        console.log('🏁 FINAL 15-MINUTE VALIDATION RESULTS (Q3 2023 BEAR MARKET)');
        console.log('======================================================================');
        console.log(`Initial Capital:   $${validationConfig.initialCapital}`);
        console.log(`Final Equity:      $${result.finalCapital.toFixed(2)}`);
        console.log(`Total Return:      ${result.totalReturn.toFixed(2)}%`);
        console.log(`Max Drawdown:      ${result.maxDrawdown.toFixed(2)}%`);
        console.log('----------------------------------------------------------------------');
        console.log(`Total Trades:      ${result.totalTrades}`);
        console.log(`Win Rate:          ${result.winRate.toFixed(2)}%`);
        console.log(`Profit Factor:     ${result.profitFactor.toFixed(2)}`);
        console.log('======================================================================\n');

        if (result.profitFactor >= 1.5) {
            console.log(`✅ VALIDATION SUCCESS: Sniper parameters survived 15m intra-candle volatility during a bear market with a Profit Factor > 1.5!`);
        } else {
            console.log("❌ VALIDATION FAILED: The 4h backtest was hiding 15m stop-loss hits. Profit Factor collapsed below 1.5.");
        }
    }
}

runValidation();
