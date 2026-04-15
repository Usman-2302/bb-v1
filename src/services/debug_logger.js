
import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

try {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const logsDir = path.join(__dirname, '../../logs');

    if (!fs.existsSync(logsDir)) {
        console.log(`Creating logs dir at ${logsDir}`);
        fs.mkdirSync(logsDir, { recursive: true });
    }

    const logger = winston.createLogger({
        level: 'info',
        transports: [
            new winston.transports.Console(),
            new winston.transports.File({ filename: path.join(logsDir, 'error.log') })
        ]
    });

    console.log('✅ Winston initialized successfully');
} catch (e) {
    console.error('❌ Error initializing Winston:', e);
}
