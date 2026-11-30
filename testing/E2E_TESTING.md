# CSE731 Software Testing — End-to-End (E2E) Test Execution & Defect Report

**Course:** CSE731: Software Testing  
**Project:** End-to-End Web Application Testing (Term I, 2026-27)  
**Target System:** ProShop v2 (MERN Stack: MongoDB, Express, React, Node.js)  
**Test Automation Framework:** Playwright v1.65 (Chromium engine)  
**Location:** `testing/tests/e2e/`

---

## 1. Executive Summary & Overall Metrics

| Metric | Count | Percentage | Assessment |
| :--- | :--- | :--- | :--- |
| **Total Test Cases Executed** | **38** | 100% | All main user and admin workflows covered |
| **Tests Passed** | **36** | **94.7%** | Registration, login, cart, checkout, profile, reviews and admin CRUD work end-to-end |
| **Tests Failed** | **2** | **5.3%** | Both are real application bugs (no test errors) |
| **Distinct Bugs Found** | **2** | — | 1 High (stock never reduced), 1 Low (inconsistent price format) |

**Approach:**
- Black-box, system-level tests that drive the real UI through complete workflows (React → Express API → MongoDB).
- **Database verification:** every test that changes data also queries MongoDB to confirm the change.
- **Page Object Model** (`testing/pages/`): one class per screen holds all its selectors.
- **Independent tests:** the DB is re-seeded before every run, and each test registers its own user.
- **Evidence:** every failed test keeps a screenshot, a video and a trace in `testing/reports/`.

---

## 2. Test Suite Status Summary

```
┌──────────────────────────────────────────┬──────────┬────────┬────────┐
│ Test Suite File                          │ Total    │ Passed │ Failed │
├──────────────────────────────────────────┼──────────┼────────┼────────┤
│ tests/e2e/01-auth.spec.js                │ 7 tests  │ 7      │ 0      │
│ tests/e2e/02-browse-cart.spec.js         │ 6 tests  │ 6      │ 0      │
│ tests/e2e/03-checkout.spec.js            │ 8 tests  │ 6      │ 2      │
│ tests/e2e/04-profile.spec.js             │ 4 tests  │ 4      │ 0      │
│ tests/e2e/05-reviews.spec.js             │ 3 tests  │ 3      │ 0      │
│ tests/e2e/06-admin-products.spec.js      │ 3 tests  │ 3      │ 0      │
│ tests/e2e/07-admin-orders.spec.js        │ 2 tests  │ 2      │ 0      │
│ tests/e2e/08-admin-users.spec.js         │ 5 tests  │ 5      │ 0      │
├──────────────────────────────────────────┼──────────┼────────┼────────┤
│ TOTAL                                    │ 38 tests │ 36     │ 2      │
└──────────────────────────────────────────┴──────────┴────────┴────────┘
```

---

## 3. Detailed Test Results

### Authentication (`01-auth.spec.js`)
1. **E2E-AUTH-01 (Passed):** New user registers and is logged in; the record is stored in the DB.
2. **E2E-AUTH-02 (Passed):** Registered user logs out and logs back in.
3. **E2E-AUTH-03 (Passed):** Seeded admin logs in and sees the Admin menu.
4. **E2E-AUTH-04 (Passed):** Normal user does not see the Admin menu.
5. **E2E-AUTH-05 (Passed):** Login with a wrong password is rejected.
6. **E2E-AUTH-06 (Passed):** Registering an already-used email is rejected, and no duplicate is created in the DB.
7. **E2E-AUTH-07 (Passed):** Logged-out user opening a protected page is sent to login.

### Browsing & Cart (`02-browse-cart.spec.js`)
1. **E2E-SHOP-01 (Passed):** Home page lists products and opens a product detail page.
2. **E2E-SHOP-02 (Passed):** Searching by keyword shows only matching products.
3. **E2E-SHOP-03 (Passed):** Out-of-stock product cannot be added to the cart.
4. **E2E-SHOP-04 (Passed):** Add items to cart, change quantity, remove an item.
5. **E2E-SHOP-05 (Passed):** Cart survives a page reload.
6. **E2E-SHOP-06 (Passed):** Guest checking out is asked to log in first.

### Checkout & Orders (`03-checkout.spec.js`)
1. **E2E-ORDER-01 (Passed):** Guest adds to cart, logs in at checkout and places an order (stored in DB).
2. **E2E-ORDER-02 (Passed):** Order above $100 gets free shipping and 15% tax (UI and DB agree).
3. **E2E-ORDER-03 (Passed):** Order of $100 or less is charged $10 shipping (boundary value $99.98).
4. **E2E-ORDER-04 (Passed):** Multi-item order is stored with every item.
5. **E2E-ORDER-05 (Passed):** Cart is emptied after the order is placed.
6. **E2E-ORDER-06 (Passed):** Placed order appears in the user's profile order history.
7. **E2E-ORDER-07 (Failed - BUG):** Placing an order does not reduce the product's stock in the DB.
8. **E2E-ORDER-08 (Failed - BUG):** Order page shows a different price format from the Place Order page.

### Profile (`04-profile.spec.js`)
1. **E2E-PROFILE-01 (Passed):** User changes their name; header and DB are updated.
2. **E2E-PROFILE-02 (Passed):** User changes their password and can log in with the new one only.
3. **E2E-PROFILE-03 (Passed):** User can still log in after changing only their name.
4. **E2E-PROFILE-04 (Passed):** Mismatched new passwords are rejected and nothing is saved.

### Reviews (`05-reviews.spec.js`)
1. **E2E-REVIEW-01 (Passed):** User posts a review; it is shown and stored, and the rating stats update.
2. **E2E-REVIEW-02 (Passed):** The same user cannot review the same product twice.
3. **E2E-REVIEW-03 (Passed):** Guest sees a sign-in prompt instead of the review form.

### Admin (`06`, `07`, `08`)
1. **E2E-ADMIN-PRODUCT-01/02/03 (Passed):** Admin creates, edits and deletes a product; the DB and shop pages reflect each change.
2. **E2E-ADMIN-ORDER-01 (Passed):** Full order lifecycle: purchase → paid → marked delivered.
3. **E2E-ADMIN-ORDER-02 (Passed):** Unpaid order cannot be marked as delivered.
4. **E2E-ADMIN-USER-01 (Passed):** Newly registered user appears in the admin user list.
5. **E2E-ADMIN-USER-02 (Passed):** Admin renames a user and grants admin rights; DB is updated.
6. **E2E-ADMIN-USER-03 (Passed):** User promoted to admin can log in and sees the Admin menu.
7. **E2E-ADMIN-USER-04 (Passed):** Admin deletes a user; the record is removed and login no longer works.
8. **E2E-ADMIN-USER-05 (Passed):** Admin accounts cannot be edited or deleted from the list.

---

## 4. Defect Catalog: All Test Failures Documented

### Defect 1 (BUG-01): `E2E-ORDER-07: placing an order reduces the product's stock in the DB`
* **Suite:** `tests/e2e/03-checkout.spec.js`
* **Observed Failure:**
  ```
  Error: countInStock should drop by the ordered quantity
  Expected: 6
  Received: 7
  ```
* **Root Cause:** `countInStock` is never updated after a purchase. In `backend/controllers/orderController.js`, `addOrderItems` only saves the order (`await order.save()`). Neither placing nor paying an order touches the product's stock; the only code that writes `countInStock` is the admin product edit.
* **Impact:** A product can be sold more times than it is in stock (overselling), and the "In Stock / Out Of Stock" status shown to customers is wrong.
* **Severity:** **High**.

---

### Defect 2 (BUG-02): `E2E-ORDER-08: order page shows the same price breakdown as the Place Order page`
* **Suite:** `tests/e2e/03-checkout.spec.js`
* **Observed Failure:**
  ```
  Shipping row — Expected: "Shipping$10.00"  Received: "Shipping$10"
  Tax row      — Expected: "Tax$15.00"       Received: "Tax$15"
  ```
* **Root Cause:** The Place Order page shows the cart's prices, which are formatted strings (`"10.00"`). The Order page (`frontend/src/screens/OrderScreen.jsx`) shows the values stored in the DB as numbers, with no formatting:
  ```javascript
  <Col>${order.shippingPrice}</Col>
  <Col>${order.taxPrice}</Col>
  ```
* **Impact:** The same order shows prices in two different formats on two screens. The amounts are correct; only the display is inconsistent.
* **Severity:** **Low** (cosmetic).

---

## 5. Notes & Scope

- **PayPal is out of scope** (third-party; the backend verifies payments with PayPal's servers). The PayPal SDK is blocked in tests, and a paid order is simulated in the DB (`common/db.js → markOrderPaid`).
- **Seed data:** seeded products store review counts (`numReviews: 12`) without any stored reviews, so review tests check the actual reviews list.
- **Tests run serially** (`workers: 1`) because all tests share one database.

## 6. How to Run

```bash
cd testing
npm run test:e2e                          # run the E2E suite (starts the app automatically)
npx playwright test -g "E2E-ORDER-07"     # run one test
npm run report                            # open the HTML report
```
