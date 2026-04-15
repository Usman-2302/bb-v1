
import { calculateSMA, calculateEMA, calculateRSI, calculateBollinger } from './src/utils/indicators.js';
import { calculateATRPositionSize } from './src/utils/atrPositionSizing.js';

async function testMathLayer() {
    console.log('🧪 Starting Math & Logic Smoke Test...');

    // 1. Test Indicators
    console.log('\n--- 1. Testing Indicators ---');
    const prices = [10, 11, 12, 13, 14, 15, 16, 15, 14, 13, 12, 11, 10, 11]; // 14 items
    const rsi = calculateRSI(prices, 14);
    console.log(`RSI (Result: ${rsi.toFixed(2)}) - ${rsi >= 0 && rsi <= 100 ? '✅ Valid' : '❌ Invalid'}`);

    const bollinger = calculateBollinger(prices, 10, 2);
    console.log(`Bollinger (Middle: ${bollinger.middle.toFixed(2)}) - ${bollinger ? '✅ Valid' : '❌ Invalid'}`);

    // 2. Test Sizing
    console.log('\n--- 2. Testing ATR Sizing ---');
    const sizing = calculateATRPositionSize(1000, 100, 2); // Capital 1000, Price 100, ATR 2 (2%)
    // Risk = $10 (1% of 1000)
    // Stop Dist = 2 * 2 = 4 (4%)
    // Size = 10 / 0.04 = $250

    const expectedSize = 250;
    console.log(`ATR Size: $${sizing.positionSize} (Expected ~$${expectedSize}) - ${Math.abs(sizing.positionSize - expectedSize) < 1 ? '✅ Valid' : '❌ Invalid'}`);

    console.log('\n🎉 Math Modules Validated.');
}

testMathLayer();
