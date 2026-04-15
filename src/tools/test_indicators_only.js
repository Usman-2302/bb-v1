
import { calculateRSI } from '../utils/indicators.js';

console.log('Test Indicators only...');
const rsi = calculateRSI([100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114], 14);
console.log('RSI:', rsi);
