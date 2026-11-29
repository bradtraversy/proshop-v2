// Central place for URLs and environment settings used by every suite.
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Read the application's own .env (MONGO_URI etc.) WITHOUT loading it into
// process.env. Loading it would leak PORT=5000 into the app that Playwright
// starts, and the React dev server would then try to use port 5000 as well.
const envFile = path.resolve(__dirname, '../../.env');
const appEnv = fs.existsSync(envFile) ? dotenv.parse(fs.readFileSync(envFile)) : {};

export const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
export const API_URL = process.env.API_URL || `http://localhost:${appEnv.PORT || 5000}`;
// Used only by the session suite to build valid / expired / forged JWTs
// (grey-box: the secret is known because we run the app locally).
export const JWT_SECRET = process.env.JWT_SECRET || appEnv.JWT_SECRET || '';

export const MONGO_URI =
  process.env.MONGO_URI || appEnv.MONGO_URI || 'mongodb://127.0.0.1:27017/proshop';
