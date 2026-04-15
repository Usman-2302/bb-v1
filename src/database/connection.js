/**
 * @fileoverview MongoDB connection manager
 * Uses Mongoose for object modeling
 */

import mongoose from 'mongoose';
import { error, info } from '../services/LoggerService.js';
import { FAIL_SAFE_ACTION } from '../config/enums.js';

const MONGODB_URI = process.env.DB_URI || 'mongodb://localhost:27017/bulletbrain';

export async function connectDB() {
    try {
        const conn = await mongoose.connect(MONGODB_URI, {
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });

        info(`✅ MongoDB Connected: ${conn.connection.host}`);

        mongoose.connection.on('error', (err) => {
            error('MongoDB connection error', { error: err.message });
        });

        mongoose.connection.on('disconnected', () => {
            error('MongoDB disconnected! Implementing fail-safe...', {
                action: FAIL_SAFE_ACTION.PAUSE_TRADING
            });
        });

        return conn;
    } catch (err) {
        error('⚠️ MongoDB connection failed (continuing without DB)', { error: err.message });
        // Don't exit - allow system to run without database
        // Trades won't persist but system will function
        return null;
    }
}

export async function disconnectDB() {
    await mongoose.disconnect();
    info('MongoDB Disconnected');
}
