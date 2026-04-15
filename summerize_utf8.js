const fs = require('fs');
const data = require('./data/backtest_results.json');
const full = data.find(x => x.period === '3yr' && x.capital === 2000) || data.find(x => x.period === '3 Years Full' && x.capital === 80);
fs.writeFileSync('./results_summary_utf8.txt', JSON.stringify(full, (k, v) => ['trades', 'equityCurve'].includes(k) ? undefined : v, 2));
