import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const API_URL = 'http://localhost:5000';

// ─────────────────────────────────────────────────────────
// Helper: Login via API and return the authenticated context
// ─────────────────────────────────────────────────────────
async function loginViaAPI(request, email, password) {
  const response = await request.post(`${API_URL}/api/users/auth`, {
    data: { email, password },
  });
  return response;
}

// ═══════════════════════════════════════════════════════════
// 1. LOGIN FORM – NEGATIVE & EDGE CASES
// ═══════════════════════════════════════════════════════════
test.describe('Login Form – Negative & Edge Cases', () => {

  test('TC-NEG-01: Login with empty email and password shows error', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.click('main button[type="submit"]');
    // The browser's native HTML5 validation should prevent submission
    // since input type="email" is required by the browser
    const emailInput = page.locator('#email');
    const isInvalid = await emailInput.evaluate(el => !el.validity.valid);
    expect(isInvalid).toBeTruthy();
  });

  test('TC-NEG-02: Login with wrong password shows toast error', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('#email', 'admin@email.com');
    await page.fill('#password', 'wrongpassword');
    await page.click('main button[type="submit"]');
    // The app shows a react-toastify error with "Invalid email or password"
    const toast = page.locator('.Toastify__toast--error');
    await expect(toast).toBeVisible({ timeout: 10000 });
    await expect(toast).toContainText('Invalid email or password');
  });

  test('TC-NEG-03: Login with non-existent email shows toast error', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('#email', 'nonexistent@email.com');
    await page.fill('#password', '123456');
    await page.click('main button[type="submit"]');
    const toast = page.locator('.Toastify__toast--error');
    await expect(toast).toBeVisible({ timeout: 10000 });
    await expect(toast).toContainText('Invalid email or password');
  });

  test('TC-NEG-04: Login with invalid email format is blocked by browser validation', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('#email', 'not-an-email');
    await page.fill('#password', '123456');
    await page.click('main button[type="submit"]');
    const emailInput = page.locator('#email');
    const isInvalid = await emailInput.evaluate(el => !el.validity.valid);
    expect(isInvalid).toBeTruthy();
  });

  test('TC-NEG-05: Login with SQL injection string in email does not crash', async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.fill('#email', "admin@email.com' OR '1'='1");
    await page.fill('#password', '123456');
    await page.click('main button[type="submit"]');
    // Browser validation blocks invalid email format, OR if it goes through,
    // the backend should safely reject it
    const emailInput = page.locator('#email');
    const isInvalid = await emailInput.evaluate(el => !el.validity.valid);
    if (!isInvalid) {
      const toast = page.locator('.Toastify__toast--error');
      await expect(toast).toBeVisible({ timeout: 10000 });
    }
    // Page should not crash — still on login or showing error
    expect(page.url()).toContain('/login');
  });
});

// ═══════════════════════════════════════════════════════════
// 2. REGISTRATION FORM – NEGATIVE & EDGE CASES
// ═══════════════════════════════════════════════════════════
test.describe('Registration Form – Negative & Edge Cases', () => {

  test('TC-NEG-06: Register with mismatched passwords shows toast error', async ({ page }) => {
    await page.goto(`${BASE_URL}/register`);
    await page.fill('#name', 'Test User');
    await page.fill('#email', 'mismatch@email.com');
    await page.fill('#password', 'password1');
    await page.fill('#confirmPassword', 'password2');
    await page.click('main button[type="submit"]');
    const toast = page.locator('.Toastify__toast--error');
    await expect(toast).toBeVisible({ timeout: 10000 });
    await expect(toast).toContainText('Passwords do not match');
  });

  test('TC-NEG-07: Register with already existing email shows error', async ({ page }) => {
    await page.goto(`${BASE_URL}/register`);
    await page.fill('#name', 'Admin User');
    await page.fill('#email', 'admin@email.com');
    await page.fill('#password', '123456');
    await page.fill('#confirmPassword', '123456');
    await page.click('main button[type="submit"]');
    const toast = page.locator('.Toastify__toast--error');
    await expect(toast).toBeVisible({ timeout: 10000 });
    await expect(toast).toContainText('User already exists');
  });

  test('TC-NEG-08: Register with empty name field is blocked', async ({ page }) => {
    await page.goto(`${BASE_URL}/register`);
    // Leave name empty
    await page.fill('#email', 'emptyname@email.com');
    await page.fill('#password', '123456');
    await page.fill('#confirmPassword', '123456');
    await page.click('main button[type="submit"]');
    // The form should either show validation or the backend rejects empty name
    // User stays on register page
    await page.waitForTimeout(2000);
    expect(page.url()).toContain('/register');
  });

  test('TC-NEG-09: Register with empty email field is blocked by browser validation', async ({ page }) => {
    await page.goto(`${BASE_URL}/register`);
    await page.fill('#name', 'No Email User');
    // Leave email empty
    await page.fill('#password', '123456');
    await page.fill('#confirmPassword', '123456');
    await page.click('main button[type="submit"]');
    const emailInput = page.locator('#email');
    const isInvalid = await emailInput.evaluate(el => !el.validity.valid);
    expect(isInvalid).toBeTruthy();
  });

  test('TC-NEG-10: Register with invalid email format is blocked', async ({ page }) => {
    await page.goto(`${BASE_URL}/register`);
    await page.fill('#name', 'Bad Email User');
    await page.fill('#email', 'bademail');
    await page.fill('#password', '123456');
    await page.fill('#confirmPassword', '123456');
    await page.click('main button[type="submit"]');
    const emailInput = page.locator('#email');
    const isInvalid = await emailInput.evaluate(el => !el.validity.valid);
    expect(isInvalid).toBeTruthy();
  });
});

// ═══════════════════════════════════════════════════════════
// 3. PRODUCT REVIEW – EDGE CASES
// ═══════════════════════════════════════════════════════════
test.describe('Product Review – Edge Cases (API bypass)', () => {

  test('TC-NEG-11: Submitting a review without authentication returns 401', async ({ request }) => {
    // First get a valid product ID
    const productsRes = await request.get(`${API_URL}/api/products`);
    const productsData = await productsRes.json();
    const productId = productsData.products[0]._id;

    // Try to post a review without any JWT cookie
    const reviewRes = await request.post(`${API_URL}/api/products/${productId}/reviews`, {
      data: { rating: 5, comment: 'Great product!' },
    });
    expect(reviewRes.status()).toBe(401);
    const body = await reviewRes.json();
    expect(body.message).toContain('Not authorized');
  });

  test('TC-NEG-12: Accessing product with invalid ObjectId returns error', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/products/invalidid123`);
    // checkObjectId middleware should catch this
    expect(response.status()).toBe(404);
  });

  test('TC-NEG-13: Accessing product with valid ObjectId format but non-existent returns 404', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/products/507f1f77bcf86cd799439011`);
    expect(response.status()).toBe(404);
    const body = await response.json();
    expect(body.message).toContain('not found');
  });
});

// ═══════════════════════════════════════════════════════════
// 4. ORDER CREATION – EDGE CASES (API bypass)
// ═══════════════════════════════════════════════════════════
test.describe('Order – Negative & Edge Cases (API bypass)', () => {

  test('TC-NEG-14: Creating an order without authentication returns 401', async ({ request }) => {
    const response = await request.post(`${API_URL}/api/orders`, {
      data: {
        orderItems: [{ _id: '507f1f77bcf86cd799439011', qty: 1 }],
        shippingAddress: { address: '123 St', city: 'NYC', postalCode: '10001', country: 'US' },
        paymentMethod: 'PayPal',
      },
    });
    expect(response.status()).toBe(401);
  });

  test('TC-NEG-15: Creating an order with empty orderItems returns 400', async ({ request }) => {
    // First login to get auth cookie
    const loginRes = await request.post(`${API_URL}/api/users/auth`, {
      data: { email: 'john@email.com', password: '123456' },
    });
    expect(loginRes.status()).toBe(200);

    // Now try to create an order with empty items
    const orderRes = await request.post(`${API_URL}/api/orders`, {
      data: {
        orderItems: [],
        shippingAddress: { address: '123 St', city: 'NYC', postalCode: '10001', country: 'US' },
        paymentMethod: 'PayPal',
      },
    });
    expect(orderRes.status()).toBe(400);
    const body = await orderRes.json();
    expect(body.message).toContain('No order items');
  });

  test('TC-NEG-16: Fetching orders for another user is not allowed (user can only see own orders)', async ({ request }) => {
    // Login as john
    await request.post(`${API_URL}/api/users/auth`, {
      data: { email: 'john@email.com', password: '123456' },
    });

    // Try to get all orders (admin-only endpoint)
    const ordersRes = await request.get(`${API_URL}/api/orders`);
    expect(ordersRes.status()).toBe(401);
  });
});
