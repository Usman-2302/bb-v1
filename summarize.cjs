const fs = require('fs');
try {
    const data = JSON.parse(fs.readFileSync('./data/backtest_results.json', 'utf8'));
    const full = data.find(x => x.period === '3 Years Full' && x.capital === 80);
    if (full) {
        fs.writeFileSync('./summary.txt', JSON.stringify({
            period: full.period,
            capital: full.capital,
            totalReturn: full.totalReturn,
            totalTrades: full.totalTrades,
            winRate: full.winRate,
            profitFactor: full.profitFactor,
            maxDrawdown: full.maxDrawdown,
            finalCapital: full.finalCapital
        }, null, 2));
    } else {
        fs.writeFileSync('./summary.txt', 'Not found');
    }
} catch (e) {
    fs.writeFileSync('./err.txt', e.toString());
}
