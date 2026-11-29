# End-to-End (E2E) Testing – ProShop v2

**Tool:** Playwright (`@playwright/test`), Chromium · **Location:** `testing/tests/e2e/`

## What was done
- Black-box, system-level tests that drive the real UI through complete user workflows
  (React frontend → Express API → MongoDB).
- **Database verification:** each test that changes data also queries MongoDB to confirm the change.
- **Page Object Model** (`testing/pages/`): every screen's selectors live in one class.
- **Independent tests:** the DB is re-seeded before every run, and each test creates its own user/product data.
- **Evidence:** failed tests keep a screenshot, a video and a trace (`testing/reports/`).

## Test coverage (38 tests)
| File | Area | Tests |
|---|---|---|
| `01-auth.spec.js` | Registration, login/logout, role-based menu, wrong password, duplicate email, protected route | 7 |
| `02-browse-cart.spec.js` | Product details, search, out-of-stock, cart add/update/remove, cart persistence | 6 |
| `03-checkout.spec.js` | Checkout → order saved in DB, shipping/tax rules, $100 shipping boundary, stock update, price display | 8 |
| `04-profile.spec.js` | Update name/password, re-login, password mismatch | 4 |
| `05-reviews.spec.js` | Post review (DB + rating), one review per user, guest restriction | 3 |
| `06-admin-products.spec.js` | Admin create / edit / delete product | 3 |
| `07-admin-orders.spec.js` | Full order lifecycle (buy → paid → delivered), unpaid order cannot be delivered | 2 |
| `08-admin-users.spec.js` | User list, edit/promote user, delete user, admin accounts protected | 5 |

## Results (Chromium)
| Total | Passed | Failed | Pass rate |
|---|---|---|---|
| 38 | 36 | 2 | 94.7% |

**Bugs found**
| ID | Test | Bug | Severity |
|---|---|---|---|
| BUG-01 | E2E-ORDER-07 | Placing an order does not reduce `countInStock`, so products can be oversold | High |
| BUG-02 | E2E-ORDER-08 | Order page shows prices as `$10` / `$15`, while the Place Order page shows `$10.00` / `$15.00` | Low |

## Scope notes
- **PayPal is out of scope** (third-party; the backend verifies payments with PayPal's servers).
  The PayPal SDK is blocked in tests, and a paid order is simulated in the DB (`common/db.js → markOrderPaid`).
- Seed data stores fake review counts (`numReviews: 12` with no stored reviews), so review tests check the real reviews list instead.

## Run
```bash
cd testing
npm run test:e2e     # run the E2E suite (starts the app automatically)
npm run report       # open the HTML report
npm run test:ui      # interactive mode
```
