# ProShop v2 – Automated Tests (Playwright)

```
testing/
├── playwright.config.js   # browsers, reports, auto-start of the app
├── global-setup.js        # re-seeds MongoDB before every run
├── common/                # shared by ALL suites
│   ├── config.js          #   URLs, Mongo URI (read from ../.env)
│   ├── test-data.js       #   seeded users/products, address, price oracle
│   ├── db.js              #   MongoDB queries to verify DB updates
│   ├── api.js             #   REST helpers for fast test setup
│   ├── session.js         #   capture / replay / mutate session data (cookie, localStorage)
│   ├── jwt.js             #   build forged / expired / tampered JWTs
│   └── fixtures.js        #   `app` (page objects), `freshUser`, PayPal blocked
├── pages/                 # Page Object Model – one class per screen
│   ├── Header.js, AuthPages.js, ShopPages.js
│   └── admin/AdminPages.js
└── tests/
    ├── e2e/               # end-to-end workflow tests
    ├── session/           # session-data based tests
    └── network/           # network failure tests
```

## Prerequisites
1. MongoDB running: `sudo systemctl start mongod`
2. App dependencies installed (`npm install` and `npm install --prefix frontend` in the repo root) and `../.env` present.
3. Test dependencies: `cd testing && npm install && npx playwright install chromium`

The app does **not** need to be running – Playwright starts `npm run dev` itself
(or reuses it if already running). The database is re-seeded before each run;
use `SKIP_SEED=1` to skip that.

## Running
| Command | What it does |
|---|---|
| `npm run test:e2e` | E2E suite |
| `npm run test:session` | Session-based suite |
| `npm run test:network` | Network-failure suite |
| `npm test` | Everything |
| `npm run test:ui` | Interactive UI mode (pick & watch tests) |
| `npm run test:headed` | Run with a visible browser |
| `npx playwright test -g "E2E-ORDER-01"` | Run one test by ID |
| `npm run report` | Open the HTML report of the last run |
| `ALL_BROWSERS=1 npm test` | Also run on Firefox and WebKit |

## Reports
- `reports/html/` – HTML report (pass/fail, durations, screenshots, videos, traces)
- `reports/results.json` – raw results (for the pass/fail summary)
- `reports/artifacts/` – screenshot, video and trace of every failed test
  (`npx playwright show-trace <path>/trace.zip` replays a failure step by step)

## Notes
- **PayPal is out of scope** (third-party; the backend verifies payments with
  PayPal's servers). The PayPal SDK is blocked in tests and a payment is
  simulated in the DB where a workflow needs a paid order (`common/db.js → markOrderPaid`).
- Tests run serially (`workers: 1`) because all tests share one database.
- Every test creates its own user/product data, so tests are independent of each other.
