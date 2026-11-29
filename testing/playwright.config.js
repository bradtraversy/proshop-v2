// Playwright configuration for all ProShop v2 test suites.
//
// Suites live in tests/<suite>/ :
//   tests/e2e      -> end-to-end workflow tests
//   tests/session  -> session-data based tests (negative/edge cases)
//   tests/network  -> network failure tests
//
// Run one suite:  npx playwright test tests/e2e
// Docs: https://playwright.dev/docs/test-configuration
import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRONTEND_URL } from './common/config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');

export default defineConfig({
  testDir: './tests',

  // Every browser talks to the SAME MongoDB database, so tests run one at a
  // time. Each test still creates its own users/products to stay independent.
  fullyParallel: false,
  workers: 1,

  retries: 0, // a failure must show up as a failure (needed for honest pass/fail rates)
  timeout: 45_000,
  expect: { timeout: 7_000 },

  // Reset the database to the seeded state once before the run.
  globalSetup: './global-setup.js',

  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }],
  ],

  // Screenshots / videos / traces of failed tests go here (evidence for bug reports).
  outputDir: 'reports/artifacts',

  use: {
    baseURL: FRONTEND_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  // Default: Chromium only. Set ALL_BROWSERS=1 to also run Firefox and WebKit
  // (WebKit needs `sudo apt-get install libavif16` on Ubuntu).
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ...(process.env.ALL_BROWSERS === '1'
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
        ]
      : []),
  ],

  // Starts the app (backend :5000 + frontend :3000) if it is not already running.
  webServer: {
    command: 'npm run dev',
    cwd: APP_ROOT,
    // 127.0.0.1, not localhost: Node resolves localhost to IPv6 (::1) first,
    // but the React dev server only listens on IPv4, so the check never succeeds.
    url: FRONTEND_URL.replace('localhost', '127.0.0.1'),
    reuseExistingServer: true,
    timeout: 180_000,
    env: { BROWSER: 'none' }, // stop create-react-app from opening a browser tab
  },
});
