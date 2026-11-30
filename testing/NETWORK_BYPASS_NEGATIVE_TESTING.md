# Network, Bypass & Negative Testing – ProShop v2

**Tool:** Playwright (`@playwright/test`), Chromium · **Location:** `testing/tests/network/`, `testing/tests/bypass/`, `testing/tests/negative/`

## Technique
- **Network failures:** `page.route()` intercepts API calls and returns HTTP 500, aborts the connection, or adds a delay. The UI must show an error or loader and must not crash.
- **Bypass / unauthorized access:** protected pages are opened directly and protected APIs are called with no token, a regular user's token, or a fake token. Every attempt must be refused.
- **Negative / edge cases:** invalid form input (empty fields, wrong password, mismatched passwords, existing email, bad email format, SQL-injection string) and invalid API input (bad ObjectId, empty order).

## Test coverage (49 tests)
| File | Area | Tests |
|---|---|---|
| `network/network-failures.spec.js` | Product, login, register and carousel APIs failing (500 / abort / slow) | 8 |
| `bypass/bypass-unauthorized.spec.js` | Protected UI routes, admin APIs as guest or regular user, fake JWTs | 25 |
| `negative/negative-edge-cases.spec.js` | Login/register form validation, invalid product IDs, invalid orders | 16 |

## Results (Chromium)
| Suite | Total | Passed | Failed |
|---|---|---|---|
| Network | 8 | 8 | 0 |
| Bypass | 25 | 25 | 0 |
| Negative | 16 | 14 | 2 |
| **Total** | **49** | **47** | **2** (95.9% pass) |

The 2 failures come from **1 bug**:
| ID | Failing tests | Bug | Severity |
|---|---|---|---|
| BUG-07 | TC-NEG-01, TC-NEG-09 | **Email fields on the login and register forms are not marked `required`**, so an empty form is sent to the server instead of being stopped in the browser. (The server rejects it, so there's no data impact.) | Low |

## What passed
- When an API returns 500 or the connection drops, the UI shows an error message or toast, and a slow API shows the loader first.
- All protected pages redirect guests to `/login`, and regular users can't reach admin pages or admin APIs (401).
- Fake and invalid-signature JWTs are rejected (401).
- The server rejects invalid input: wrong credentials, an existing email, a bad ObjectId (error), a non-existent product (404), an empty order (400).

## Notes
- **Test fix during review:** the first run showed 14 failures. 12 of them were test errors, not app bugs:
  - `button[type="submit"]` also matched the header's **Search** button, so the forms were never submitted. Fixed to `main button[type="submit"]`.
  - `locator('header, nav')` matched two elements (strict-mode error). Fixed to `locator('header')`.
- TC-BYP-25 (old cookie after logout) accepts both 200 and 401, so it can't fail. The real behaviour, that the old token still works, is tested and reported in `SESSION_TESTING.md` (SESSION-INVALID-01, BUG-04).

## Run
```bash
cd testing
npm run test:network
npm run test:bypass
npm run test:negative
npm run report     # HTML report
```
