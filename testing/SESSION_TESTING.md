# CSE731 Software Testing — Session-Data Based Test Execution & Defect Report

**Course:** CSE731: Software Testing  
**Project:** End-to-End Web Application Testing (Term I, 2026-27)  
**Target System:** ProShop v2 (MERN Stack: MongoDB, Express, React, Node.js)  
**Test Automation Framework:** Playwright v1.65 (Chromium engine)  
**Location:** `testing/tests/session/`

---

## 1. Executive Summary & Overall Metrics

| Metric | Count | Percentage | Assessment |
| :--- | :--- | :--- | :--- |
| **Total Test Cases Executed** | **34** | 100% | Session creation, tampering, invalidation, isolation and replay |
| **Tests Passed** | **27** | **79.4%** | Token verification and server-side role checks are strong |
| **Tests Failed** | **7** | **20.6%** | All real application bugs (no test errors) |
| **Token & Client-Storage Tampering Tests** | **13 / 13 Passed** | **100%** | Forged/expired tokens and edited `localStorage` are all rejected |
| **Invalidation & Isolation Tests** | **4 / 10 Passed** | **40%** | Sessions are not ended server-side; orders are not owner-checked |
| **Distinct Bugs Found** | **4** | — | 1 High (any user can read any order), 3 Medium |

### Technique
ProShop keeps session data in two places:

| Where | Data | Who can change it |
|---|---|---|
| Server session | `jwt` cookie: HTTP-only JWT `{ userId }`, valid for 30 days | the server sets it; an attacker can steal or replay it |
| Client session | `localStorage`: `userInfo` (name, email, **isAdmin**) and `cart` (items, prices, address) | **the user**, through DevTools |

The tests **capture, replay and mutate** this session data to create negative and edge cases:
1. **Mutate the token:** corrupted signature, changed payload, wrong secret, `alg: none`, expired, garbage values.
2. **Mutate client storage:** set `isAdmin: true`, forge a user with no cookie, impersonate another user, change cart prices.
3. **Replay a captured session after events that should end it:** logout, password change, account deletion, demotion.
4. **Swap sessions between users:** user B's session asks for user A's data, and the next user on a shared browser.
5. **User-session replay:** record every API request of a real shopping session (saved to `reports/sessions/`), then replay it with the original session, with no session, with another user's session, and with a mutated request body.

Every test checks the server's response and the database, not just the UI.

---

## 2. Test Suite Status Summary

```
┌──────────────────────────────────────────────────────┬──────────┬────────┬────────┐
│ Test Suite File                                      │ Total    │ Passed │ Failed │
├──────────────────────────────────────────────────────┼──────────┼────────┼────────┤
│ tests/session/01-session-lifecycle.spec.js           │ 6 tests  │ 6      │ 0      │
│ tests/session/02-token-tampering.spec.js             │ 8 tests  │ 8      │ 0      │
│ tests/session/03-client-storage-tampering.spec.js    │ 5 tests  │ 5      │ 0      │
│ tests/session/04-session-invalidation.spec.js        │ 5 tests  │ 1      │ 4      │
│ tests/session/05-session-isolation.spec.js           │ 5 tests  │ 3      │ 2      │
│ tests/session/06-session-replay.spec.js              │ 5 tests  │ 4      │ 1      │
├──────────────────────────────────────────────────────┼──────────┼────────┼────────┤
│ TOTAL                                                │ 34 tests │ 27     │ 7      │
└──────────────────────────────────────────────────────┴──────────┴────────┴────────┘
```

---

## 3. Detailed Test Results

### Session Lifecycle (`01-session-lifecycle.spec.js`)
1. **SESSION-LIFE-01 (Passed):** Login creates an HTTP-only, SameSite=Strict `jwt` cookie and a `userInfo` entry.
2. **SESSION-LIFE-02 (Passed):** The session cookie is not readable from JavaScript (`document.cookie`).
3. **SESSION-LIFE-03 (Passed):** The session survives a page reload and is shared with a new tab.
4. **SESSION-LIFE-04 (Passed):** A different browser (new context) does not share the session.
5. **SESSION-LIFE-05 (Passed):** Logout removes the cookie and all client session data.
6. **SESSION-LIFE-06 (Passed):** Protected APIs reject requests without a session (401).

### Token Tampering (`02-token-tampering.spec.js`)
1. **SESSION-TOKEN-01 (Passed):** A valid token is accepted (control case).
2. **SESSION-TOKEN-02 (Passed):** A token with a corrupted signature is rejected.
3. **SESSION-TOKEN-03 (Passed):** Payload changed to the admin's id (signature not updated) is rejected.
4. **SESSION-TOKEN-04 (Passed):** A token signed with a different secret is rejected.
5. **SESSION-TOKEN-05 (Passed):** An unsigned token (`alg: none`) is rejected.
6. **SESSION-TOKEN-06 (Passed):** An expired token is rejected.
7. **SESSION-TOKEN-07 (Passed):** Garbage / empty cookie values are rejected with 401.
8. **SESSION-TOKEN-08 (Passed):** The UI logs the user out when the cookie is replaced by a tampered one.

### Client-Storage Tampering (`03-client-storage-tampering.spec.js`)
1. **SESSION-STORE-01 (Passed):** Setting `isAdmin: true` in `localStorage` shows no admin data; the user is logged out.
2. **SESSION-STORE-02 (Passed):** A forged admin session cannot create products (DB unchanged).
3. **SESSION-STORE-03 (Passed):** A forged `userInfo` with no cookie shows no protected data.
4. **SESSION-STORE-04 (Passed):** Switching `userInfo` to another user still returns the real user's own data.
5. **SESSION-STORE-05 (Passed):** A cart price changed to $1 in `localStorage` is not charged; the server uses the DB price.

### Session Invalidation (`04-session-invalidation.spec.js`)
1. **SESSION-INVALID-01 (Failed - BUG):** A token captured before logout still works after logout.
2. **SESSION-INVALID-02 (Failed - BUG):** Existing sessions are not ended when the user changes their password.
3. **SESSION-INVALID-03 (Failed - BUG):** A deleted account's session gets HTTP 500 instead of 401.
4. **SESSION-INVALID-04 (Failed - BUG):** A deleted user stays "logged in" in the browser.
5. **SESSION-INVALID-05 (Passed):** A demoted admin loses admin API access immediately (same session).

### Session Isolation (`05-session-isolation.spec.js`)
1. **SESSION-ISO-01 (Failed - BUG):** User B's session can read user A's order through the API.
2. **SESSION-ISO-02 (Failed - BUG):** User B opening user A's order URL sees A's personal data.
3. **SESSION-ISO-03 (Passed):** "My Orders" only lists orders of the session owner.
4. **SESSION-ISO-04 (Passed):** The next user on the same browser does not inherit the previous user's cart or address.
5. **SESSION-ISO-05 (Passed):** Logout in one tab ends the session in the other tab.

### Session Record & Replay (`06-session-replay.spec.js`)
1. **SESSION-REPLAY-01 (Passed):** A full shopping session (browse → cart → order → profile) is recorded to `reports/sessions/recorded-shopping-session.json`.
2. **SESSION-REPLAY-02 (Passed):** Replaying with the original session gives the same responses; replaying the order creates exactly one new order.
3. **SESSION-REPLAY-03 (Passed):** Replaying without a session: every protected request is refused (401).
4. **SESSION-REPLAY-04 (Failed - BUG):** Replaying with another user's session can read the owner's order.
5. **SESSION-REPLAY-05 (Passed):** A replayed order with a mutated price, user and `isPaid` is priced from the DB, owned by the session user and unpaid.

---

## 4. Defect Catalog: All 7 Test Failures Documented

### Group 1: Order Ownership Not Checked — BUG-03 (3 Tests)

#### Defect 1: `SESSION-ISO-01: user B's session cannot read user A's order via the API`
* **Suite:** `tests/session/05-session-isolation.spec.js`
* **Observed Failure:**
  ```
  Error: status 200; leaked: {"_id":"6b0d6cfc...","name":"Test user 1796...","email":"user_1796...@test.com"}
  Expected value: 200
  Received array: [401, 403, 404]
  ```
* **Root Cause:** In `backend/controllers/orderController.js`, `getOrderById` only checks that the user is logged in (`protect`). It never checks that the order belongs to that user:
  ```javascript
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (order) {
    res.json(order);   // returned to ANY logged-in user
  }
  ```
* **Impact:** Any registered user who knows or guesses an order id can read another customer's name, email, shipping address, items and payment status (IDOR / broken access control).
* **Severity:** **High**.

---

#### Defect 2: `SESSION-ISO-02: user B opening user A's order URL in the UI sees none of A's data`
* **Suite:** `tests/session/05-session-isolation.spec.js`
* **Observed Failure:**
  ```
  expect(locator).toHaveCount(expected) failed
  Locator:  getByText('user_1796...@test.com')
  Expected: 0
  Received: 1
  ```
* **Root Cause:** Same as Defect 1. The Order page (`/order/:id`) loads the order from `GET /api/orders/:id`, so user B's browser shows user A's email and address.
* **Severity:** **High** (same bug as Defect 1, reproduced through the UI).

---

#### Defect 3: `SESSION-REPLAY-04: replay with ANOTHER user's session cannot reach the owner's resources`
* **Suite:** `tests/session/06-session-replay.spec.js`
* **Observed Failure:**
  ```
  Error: /api/orders/6b0d6d0e... returned 200
  Expected value: 200
  Received array: [401, 403, 404]
  ```
* **Root Cause:** Same as Defect 1. Replaying the recorded owner's requests with an intruder's session still returns the owner's order.
* **Severity:** **High** (same bug as Defect 1, found by session replay).

---

### Group 2: Session Not Ended on the Server — BUG-04, BUG-05 (2 Tests)

#### Defect 4 (BUG-04): `SESSION-INVALID-01: session token captured before logout no longer works after logout`
* **Suite:** `tests/session/04-session-invalidation.spec.js`
* **Observed Failure:**
  ```
  Error: replayed token after logout
  Expected: 401
  Received: 200
  ```
* **Root Cause:** In `backend/controllers/userController.js`, logout only asks the browser to delete its cookie. The JWT itself stays valid until it expires (30 days, `backend/utils/generateToken.js`), and there is no server-side blacklist:
  ```javascript
  const logoutUser = (req, res) => {
    res.clearCookie('jwt');
    res.status(200).json({ message: 'Logged out successfully' });
  };
  ```
* **Impact:** A token stolen or copied before logout keeps working for up to 30 days.
* **Severity:** **Medium**.

---

#### Defect 5 (BUG-05): `SESSION-INVALID-02: existing sessions end when the user changes their password`
* **Suite:** `tests/session/04-session-invalidation.spec.js`
* **Observed Failure:**
  ```
  Error: old device session after password change
  Expected: 401
  Received: 200
  ```
* **Root Cause:** `updateUserProfile` saves the new password, but the JWT contains only `{ userId }`, and `protect` never compares the token with the password or a token version. Old tokens therefore stay valid.
* **Impact:** Changing the password, the usual response to a stolen account, does not log the attacker out.
* **Severity:** **Medium**.

---

### Group 3: Deleted User's Session Causes a Server Error — BUG-06 (2 Tests)

#### Defect 6 (BUG-06): `SESSION-INVALID-03: session of a deleted account is rejected with 401`
* **Suite:** `tests/session/04-session-invalidation.spec.js`
* **Observed Failure:**
  ```
  Error: deleted user session
  Expected: 401
  Received: 500
  ```
* **Root Cause:** In `backend/middleware/authMiddleware.js`, `protect` does not check whether the user still exists. For a deleted user `findById` returns `null`, `next()` is still called, and the controller then crashes on `req.user._id`:
  ```javascript
  req.user = await User.findById(decoded.userId).select('-password');  // null for a deleted user
  next();                                                                // no "user not found → 401"
  ```
* **Severity:** **Medium**.

---

#### Defect 7 (BUG-06): `SESSION-INVALID-04: deleted user still "logged in" in the browser is logged out on next action`
* **Suite:** `tests/session/04-session-invalidation.spec.js`
* **Observed Failure:**
  ```
  expect(page).toHaveURL(expected) failed
  Expected pattern: /\/login/
  Received string:  "http://localhost:3000/profile"
  ```
* **Root Cause:** Follows from Defect 6. The frontend (`frontend/src/slices/apiSlice.js`) logs the user out only on **401**. Because the server answers **500**, the deleted user's browser keeps showing them as logged in.
* **Severity:** **Medium** (same bug as Defect 6, seen in the UI).

---

## 5. Summary of Findings

| Bug | Failing tests | Description | Severity |
|---|---|---|---|
| BUG-03 | SESSION-ISO-01, ISO-02, REPLAY-04 | Any logged-in user can view any order | **High** |
| BUG-04 | SESSION-INVALID-01 | Logout does not end the session on the server | Medium |
| BUG-05 | SESSION-INVALID-02 | Password change does not end existing sessions | Medium |
| BUG-06 | SESSION-INVALID-03, INVALID-04 | Deleted user's token gives 500 instead of 401; UI stays logged in | Medium |

**Defences that work:** forged, tampered, expired and unsigned tokens are all rejected. Fake `isAdmin` and edited cart prices in `localStorage` have no effect because the server checks the role and recalculates prices on every request. The session cookie is HTTP-only and SameSite=Strict, and demoting an admin takes effect immediately.

**Notes:**
- Valid-but-expired tokens are signed with `JWT_SECRET` from `../.env` (grey-box; available because the app runs locally).
- `nodemonConfig.ignore` was added to the app's `package.json` so that files the tests write (session logs, reports) don't restart the backend mid-run. This is dev tooling only.

## 6. How to Run

```bash
cd testing
npm run test:session                         # run the session suite
npx playwright test -g "SESSION-ISO-01"      # run one test
npm run report                               # HTML report (failures include screenshot, video, trace)
```
Recorded session log: `testing/reports/sessions/recorded-shopping-session.json`
