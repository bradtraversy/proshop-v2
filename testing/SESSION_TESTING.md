# Session-Data Based Testing – ProShop v2

**Tool:** Playwright (`@playwright/test`), Chromium · **Location:** `testing/tests/session/`

## Technique
ProShop keeps session data in two places:
| Where | Data | Who can change it |
|---|---|---|
| Server session | `jwt` cookie: HTTP-only JWT `{ userId }`, valid for 30 days | the server sets it; an attacker can steal or replay it |
| Client session | `localStorage`: `userInfo` (name, email, **isAdmin**) and `cart` (items, prices, address) | **the user**, through DevTools |

The tests **capture, replay and mutate** this session data to produce negative and edge cases:
1. **Mutate the token:** corrupted signature, changed payload, wrong secret, `alg: none`, expired, garbage values.
2. **Mutate client storage:** set `isAdmin: true`, forge a user with no cookie, impersonate another user, change cart prices.
3. **Replay a captured session after events that should end it:** logout, password change, account deletion, demotion.
4. **Swap sessions between users:** user B's session asks for user A's data, and the next user on a shared browser.
5. **User-session replay:** record every API request of a real shopping session (saved to `reports/sessions/`), then replay it
   with the original session, with no session, with another user's session, and with a mutated request body.

Every test checks the server's response and the database, not just the UI.

## Test coverage (34 tests)
| File | Area | Tests |
|---|---|---|
| `01-session-lifecycle.spec.js` | Cookie flags (HttpOnly, SameSite), reload/new tab, separate browser, logout cleanup, 401 without session | 6 |
| `02-token-tampering.spec.js` | Forged / expired / corrupted JWTs; UI logs out on a tampered cookie | 8 |
| `03-client-storage-tampering.spec.js` | Fake `isAdmin`, forged `userInfo`, impersonation, tampered cart price | 5 |
| `04-session-invalidation.spec.js` | Old token after logout / password change / account deletion / demotion | 5 |
| `05-session-isolation.spec.js` | Reading another user's order (API + UI), "My Orders", shared browser, multi-tab logout | 5 |
| `06-session-replay.spec.js` | Record a session, then replay it as owner / no session / other user / mutated body | 5 |

## Results (Chromium)
| Total | Passed | Failed | Pass rate |
|---|---|---|---|
| 34 | 27 | 7 | 79.4% |

The 7 failures come from **4 bugs**:
| ID | Failing tests | Bug | Severity |
|---|---|---|---|
| BUG-03 | SESSION-ISO-01, ISO-02, REPLAY-04 | **Any logged-in user can view any order** (`GET /api/orders/:id` has no ownership check). Exposes another customer's name, email, address and items. | **High** |
| BUG-04 | SESSION-INVALID-01 | **Logout does not end the session on the server.** It only deletes the cookie, so a token captured earlier stays valid for 30 days. | Medium |
| BUG-05 | SESSION-INVALID-02 | **Changing the password does not end existing sessions**, so a stolen session survives a password reset. | Medium |
| BUG-06 | SESSION-INVALID-03, INVALID-04 | **A deleted user's token causes a 500 error instead of 401**, and the browser stays "logged in" because the app only logs out on 401. | Medium |

## What passed (the defences that work)
- Forged, tampered, expired and unsigned tokens are all rejected (401), and the UI clears the session.
- Setting `isAdmin: true` in localStorage shows no admin data and doesn't change the DB, because the server checks the role on every request.
- Prices edited in the client cart are ignored: the server recalculates them from the DB.
- The session cookie can't be read from JavaScript (HttpOnly), and logout clears all client data.
- Demoting an admin takes effect immediately, and the next user on a shared browser doesn't inherit the previous user's cart.

## Notes
- **Grey-box detail:** valid-but-expired tokens are signed with `JWT_SECRET` from `../.env`, which is available because the app runs locally.
- `nodemonConfig.ignore` was added to the app's `package.json` so that files the tests write (session logs, reports)
  don't restart the backend mid-run. This is dev tooling only and doesn't change app behaviour.

## Run
```bash
cd testing
npm run test:session                         # run the session suite
npx playwright test -g "SESSION-ISO-01"      # run one test
npm run report                               # HTML report (failures include screenshot, video, trace)
```
Recorded session log: `testing/reports/sessions/recorded-shopping-session.json`
