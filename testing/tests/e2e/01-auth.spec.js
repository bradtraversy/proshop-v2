// E2E workflow: user registration, login and logout.
import { test, expect } from '../../common/fixtures.js';
import { SEEDED_USERS, newUserData } from '../../common/test-data.js';
import { findUserByEmail } from '../../common/db.js';

test.describe('E2E-AUTH: Registration & authentication', () => {
  test('E2E-AUTH-01: new user registers and is logged in; record is stored in DB', async ({ app, page }) => {
    const user = newUserData('reg');

    await app.register.goto();
    await app.register.register(user);

    // UI: user lands on the home page already logged in
    await expect(page).toHaveURL('/');
    await app.header.expectLoggedInAs(user.name);

    // DB: user document exists, is not an admin, and the password is hashed
    const dbUser = await findUserByEmail(user.email);
    expect(dbUser).not.toBeNull();
    expect(dbUser.name).toBe(user.name);
    expect(dbUser.isAdmin).toBe(false);
    expect(dbUser.password).not.toBe(user.password);
    expect(dbUser.password).toMatch(/^\$2[aby]\$/); // bcrypt hash
  });

  test('E2E-AUTH-02: registered user logs out and logs back in', async ({ app, freshUser }) => {
    await app.login.loginAs(freshUser);

    await app.header.logout();
    await app.header.expectLoggedOut();

    await app.login.login(freshUser.email, freshUser.password);
    await app.header.expectLoggedInAs(freshUser.name);
  });

  test('E2E-AUTH-03: seeded admin logs in and sees the Admin menu', async ({ app }) => {
    await app.login.loginAs(SEEDED_USERS.admin);
    await expect(app.header.adminMenu).toBeVisible();
  });

  test('E2E-AUTH-04: normal user does not see the Admin menu', async ({ app }) => {
    await app.login.loginAs(SEEDED_USERS.john);
    await expect(app.header.adminMenu).toHaveCount(0);
  });

  test('E2E-AUTH-05: login with a wrong password is rejected', async ({ app, page, freshUser }) => {
    await app.login.goto();
    await app.login.login(freshUser.email, 'wrong-password');

    await app.expectToast('Invalid email or password');
    await expect(page).toHaveURL(/\/login/);
    await app.header.expectLoggedOut();
  });

  test('E2E-AUTH-06: registering an already-used email is rejected; no duplicate in DB', async ({ app, page, freshUser }) => {
    await app.register.goto();
    await app.register.register({ ...freshUser, name: 'Duplicate Person' });

    await app.expectToast('User already exists');
    await expect(page).toHaveURL(/\/register/);
    const dbUser = await findUserByEmail(freshUser.email);
    expect(dbUser.name).toBe(freshUser.name); // original record untouched
  });

  test('E2E-AUTH-07: logged-out user opening a protected page is sent to login', async ({ app, page }) => {
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
    await expect(app.login.submit).toBeVisible();
  });
});
