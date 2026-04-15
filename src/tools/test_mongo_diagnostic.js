/**
 * MongoDB Connection Diagnostic Script
 * Provides detailed error information
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import dns from 'dns';

const DB_URI = process.env.DB_URI;

console.log('='.repeat(50));
console.log('🔍 MONGODB DIAGNOSTIC');
console.log('='.repeat(50));

// 1. Show connection string (masked password)
console.log('\n📋 Connection String Analysis:');
const maskedUri = DB_URI.replace(/:([^@]+)@/, ':****@');
console.log(`   URI: ${maskedUri}`);

// 2. Extract host for DNS check
const hostMatch = DB_URI.match(/@([^/]+)/);
const host = hostMatch ? hostMatch[1] : 'unknown';
console.log(`   Host: ${host}`);

// 3. DNS Resolution Test
console.log('\n🔍 DNS Resolution Test:');
try {
    const srvHost = `_mongodb._tcp.${host.replace(':27017', '')}`;
    console.log(`   Resolving SRV: ${srvHost}`);

    dns.resolveSrv(srvHost, (err, addresses) => {
        if (err) {
            console.log(`   ❌ DNS SRV lookup failed: ${err.code}`);
            console.log(`   This might indicate a network/firewall issue.`);
        } else {
            console.log(`   ✅ DNS resolved to ${addresses.length} server(s):`);
            addresses.forEach(addr => {
                console.log(`      - ${addr.name}:${addr.port}`);
            });
        }

        // Continue with connection test
        testConnection();
    });
} catch (err) {
    console.log(`   ❌ DNS Error: ${err.message}`);
    testConnection();
}

async function testConnection() {
    console.log('\n📡 Connection Attempt:');

    try {
        console.log('   Connecting with 15s timeout...');

        await mongoose.connect(DB_URI, {
            serverSelectionTimeoutMS: 15000,
            socketTimeoutMS: 45000,
            connectTimeoutMS: 15000
        });

        console.log('   ✅ CONNECTION SUCCESSFUL!');
        console.log(`   Host: ${mongoose.connection.host}`);
        console.log(`   Database: ${mongoose.connection.name}`);

        await mongoose.disconnect();
        console.log('   Disconnected cleanly.');

    } catch (err) {
        console.log(`   ❌ Connection Failed!`);
        console.log(`   Error Name: ${err.name}`);
        console.log(`   Error Code: ${err.code || 'N/A'}`);
        console.log(`   Full Message: ${err.message}`);

        // Check for specific error types
        if (err.message.includes('ENOTFOUND')) {
            console.log('\n💡 Diagnosis: DNS resolution failed.');
            console.log('   - Check your internet connection');
            console.log('   - Check if the cluster hostname is correct');
        } else if (err.message.includes('ETIMEDOUT') || err.message.includes('timed out')) {
            console.log('\n💡 Diagnosis: Connection timed out.');
            console.log('   - Firewall may be blocking MongoDB ports (27017)');
            console.log('   - VPN may be interfering');
            console.log('   - Try disabling VPN temporarily');
        } else if (err.message.includes('authentication')) {
            console.log('\n💡 Diagnosis: Authentication failed.');
            console.log('   - Check username and password');
            console.log('   - URL-encode special characters in password');
        } else if (err.message.includes('whitelist')) {
            console.log('\n💡 Diagnosis: IP not whitelisted.');
            console.log('   - Add 0.0.0.0/0 to Network Access in Atlas');
        }
    }

    console.log('\n' + '='.repeat(50));
    process.exit(0);
}
