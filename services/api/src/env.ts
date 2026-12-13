import { existsSync } from 'node:fs';
import path from 'node:path';

// Load services/api/.env automatically in Node >= 20.12 without extra dependencies.
const candidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../.env'),
];

for (const envPath of candidates) {
  if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath);
    break;
  }
}
