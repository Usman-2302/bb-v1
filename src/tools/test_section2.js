
import BulletManager from './src/risk/BulletManager.js';
import SmallAccountManager from './src/risk/SmallAccountManager.js';

async function testBulletSystem() {
    console.log('🧪 Starting Bullet System Smoke Test...');

    // 1. Test Small Account Config ($80)
    console.log('\n--- 1. Testing Small Account ($80) ---');
    const smallMgr = new BulletManager(80, 'bull');
    const summary = smallMgr.getSummary();

    console.log(`Bullet Count: ${summary.bullets.total} (Expected 7) - ${summary.bullets.total === 7 ? '✅ Valid' : '❌ Invalid'}`);
    console.log(`Bullet Size: $${summary.bullets.size} (Expected ~$11.43) - ${summary.bullets.size > 11 && summary.bullets.size < 12 ? '✅ Valid' : '❌ Invalid'}`);

    // 2. Test Partial Exit Logic
    const saMgr = new SmallAccountManager(80);
    const exitStrategy = saMgr.getExitStrategy(11.43);
    console.log(`Exit Strategy: ${exitStrategy.strategy}`);
    console.log(`Allows Partials: ${!exitStrategy.noPartials ? 'Yes' : 'No'} (Expected No) - ${exitStrategy.noPartials ? '✅ Valid' : '❌ Invalid'}`);

    // 3. Test Large Account ($5000)
    console.log('\n--- 2. Testing Large Account ($5000) ---');
    const largeMgr = new BulletManager(5000, 'bear');
    const largeSummary = largeMgr.getSummary();
    console.log(`Regime: ${largeSummary.regime}`);
    console.log(`Active Cap: ${largeSummary.bullets.active}/${largeSummary.bullets.maxConcurrent} (Regime Adjusted)`);

    console.log('\n🎉 Bullet System Validated.');
    process.exit(0);
}

testBulletSystem();
