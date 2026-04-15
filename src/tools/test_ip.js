
import fetch from 'node-fetch';

async function checkIP() {
    console.log('🌍 Checking IP address...');
    try {
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        console.log(`✅ Current IP: ${data.ip}`);
    } catch (err) {
        console.error(`❌ IP Check Failed: ${err.message}`);
    }
}

checkIP();
