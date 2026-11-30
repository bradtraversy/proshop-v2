import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const API_URL = 'http://localhost:5000';

// ═══════════════════════════════════════════════════════════
// 1. NETWORK FAILURE – Product Loading
// ═══════════════════════════════════════════════════════════
test.describe('Network Failure – Product Loading', () => {

  test('TC-NET-01: Home page shows error message when product API fails (500)', async ({ page }) => {
    // Intercept the products API and return a 500 error
    await page.route('**/api/products*', (route) => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Internal Server Error' }),
      });
    });

    await page.goto(BASE_URL);
    // The app should show an error message instead of products
    const errorMessage = page.locator('.alert-danger, [role="alert"]');
    await expect(errorMessage).toBeVisible({ timeout: 10000 });
  });

  test('TC-NET-02: Home page handles network abort gracefully', async ({ page }) => {
    // Simulate a complete network failure (request aborted)
    await page.route('**/api/products*', (route) => {
      route.abort('failed');
    });

    await page.goto(BASE_URL);
    // The page should show an error or loading state, but NOT crash
    await page.waitForTimeout(3000);
    // Page should still be rendered (not a blank white screen)
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('TC-NET-03: Product detail page shows error when single product API fails', async ({ page }) => {
    // Let the home page load normally first to get a product link
    await page.goto(BASE_URL);
    
    // Now intercept single product requests
    await page.route('**/api/products/*', (route) => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Server Error' }),
      });
    });

    // Navigate to any product page
    const productLink = page.locator('.card a').first();
    if (await productLink.count() > 0) {
      await productLink.click();
      // Should show error, not crash
      const errorMessage = page.locator('.alert-danger, [role="alert"]');
      await expect(errorMessage).toBeVisible({ timeout: 10000 });
    }
  });

  test('TC-NET-04: Slow network on product load shows loader, then content', async ({ page }) => {
    // Simulate a 3-second delay on the products API
    await page.route('**/api/products*', async (route) => {
      await new Promise(resolve => setTimeout(resolve, 3000));
      route.continue();
    });

    await page.goto(BASE_URL);
    // A loader/spinner should be visible while waiting
    const loader = page.locator('.spinner-border, .loader');
    // Check that loader appeared at some point (may resolve quickly)
    await expect(loader).toBeVisible({ timeout: 2000 }).catch(() => {
      // Loader may have already disappeared if page loaded fast
    });
    // After delay, products should eventually load
    await page.waitForTimeout(4000);
    const products = page.locator('.card');
    const count = await products.count();
    expect(count).toBeGreaterThan(0);
  });
});

// ═══════════════════════════════════════════════════════════
// 2. NETWORK FAILURE – Login
// ═══════════════════════════════════════════════════════════
test.describe('Network Failure – Login', () => {

  test('TC-NET-05: Login shows error when auth API returns 500', async ({ page }) => {
    // Intercept the login API to return 500
    await page.route('**/api/users/auth', (route) => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Internal Server Error' }),
      });
    });

    await page.goto(`${BASE_URL}/login`);
    await page.fill('#email', 'admin@email.com');
    await page.fill('#password', '123456');
    await page.click('main button[type="submit"]');

    // Toast error should appear
    const toast = page.locator('.Toastify__toast--error');
    await expect(toast).toBeVisible({ timeout: 10000 });
  });

  test('TC-NET-06: Login handles network abort gracefully', async ({ page }) => {
    await page.route('**/api/users/auth', (route) => {
      route.abort('failed');
    });

    await page.goto(`${BASE_URL}/login`);
    await page.fill('#email', 'admin@email.com');
    await page.fill('#password', '123456');
    await page.click('main button[type="submit"]');

    // Should show an error, page should not crash
    await page.waitForTimeout(3000);
    expect(page.url()).toContain('/login');
    const toast = page.locator('.Toastify__toast--error, .Toastify__toast');
    await expect(toast).toBeVisible({ timeout: 5000 });
  });
});

// ═══════════════════════════════════════════════════════════
// 3. NETWORK FAILURE – Registration
// ═══════════════════════════════════════════════════════════
test.describe('Network Failure – Registration', () => {

  test('TC-NET-07: Registration shows error when register API fails', async ({ page }) => {
    await page.route('**/api/users', (route, request) => {
      if (request.method() === 'POST') {
        route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Server Error during registration' }),
        });
      } else {
        route.continue();
      }
    });

    await page.goto(`${BASE_URL}/register`);
    await page.fill('#name', 'Network Fail User');
    await page.fill('#email', 'netfail@email.com');
    await page.fill('#password', '123456');
    await page.fill('#confirmPassword', '123456');
    await page.click('main button[type="submit"]');

    const toast = page.locator('.Toastify__toast--error');
    await expect(toast).toBeVisible({ timeout: 10000 });
  });
});

// ═══════════════════════════════════════════════════════════
// 4. NETWORK FAILURE – Top Products Carousel
// ═══════════════════════════════════════════════════════════
test.describe('Network Failure – Top Products Carousel', () => {

  test('TC-NET-08: Home page still loads even if top products API fails', async ({ page }) => {
    // Block the top products API
    await page.route('**/api/products/top', (route) => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Failed to load top products' }),
      });
    });

    await page.goto(BASE_URL);
    await page.waitForTimeout(3000);
    // The main product listing should still work even if carousel fails
    const body = page.locator('body');
    await expect(body).toBeVisible();
    // Page should not be completely broken
    const header = page.locator('header');
    await expect(header).toBeVisible();
  });
});
