// Custom Playwright fixtures shared by all suites.
// Import { test, expect } from here instead of '@playwright/test'.
import { test as base, expect } from '@playwright/test';
import { newUserData } from './test-data.js';
import { registerUserViaApi } from './api.js';
import { Pages } from '../pages/index.js';

export const test = base.extend({
  // Blocks the PayPal SDK (third-party, out of scope) so tests do not depend on
  // an external service or the internet. Applied automatically to every test.
  page: async ({ page }, use) => {
    await page.route(/paypal\.com/, (route) => route.abort());
    await use(page);
  },

  // All page objects, ready to use: ({ app }) => app.login.goto()
  app: async ({ page }, use) => {
    await use(new Pages(page));
  },

  // A brand-new user registered through the API (not logged in in the browser).
  freshUser: async ({}, use) => {
    const data = newUserData('user');
    const created = await registerUserViaApi(data);
    await use({ ...data, _id: created._id });
  },
});

export { expect };
