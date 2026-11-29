// SESSION-LIFE: how the session is created, carried and destroyed (baseline).
import { test, expect } from '../../common/fixtures.js';
import { getJwtCookie, readLocalStorage, apiRequest } from '../../common/session.js';
import { decodeJwt, nowSeconds } from '../../common/jwt.js';

test.describe('SESSION-LIFE: Session lifecycle', () => {
  test('SESSION-LIFE-01: login creates an HTTP-only, SameSite=Strict jwt cookie and a userInfo entry', async ({ app, page, context, freshUser }) => {
    await app.login.loginAs(freshUser);

    const cookie = await getJwtCookie(context);
    expect(cookie, 'jwt cookie set').toBeTruthy();
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe('Strict');

    // Token carries only the user id and expires in ~30 days
    const payload = decodeJwt(cookie.value);
    expect(payload.userId).toBe(freshUser._id);
    expect(payload.exp - nowSeconds()).toBeGreaterThan(29 * 24 * 3600);

    // Client session copy
    const userInfo = await readLocalStorage(page, 'userInfo');
    expect(userInfo).toMatchObject({ _id: freshUser._id, email: freshUser.email, isAdmin: false });
  });

  test('SESSION-LIFE-02: session cookie is not readable from JavaScript (document.cookie)', async ({ app, page, freshUser }) => {
    await app.login.loginAs(freshUser);
    const visible = await page.evaluate(() => document.cookie);
    expect(visible).not.toContain('jwt=');
  });

  test('SESSION-LIFE-03: session survives page reload and is shared with a new tab', async ({ app, page, context, freshUser }) => {
    await app.login.loginAs(freshUser);
    await page.reload();
    await app.header.expectLoggedInAs(freshUser.name);

    const tab2 = await context.newPage();
    await tab2.goto('/profile');
    await expect(tab2.locator('#username')).toHaveText(freshUser.name);
    await expect(tab2.getByLabel('Email Address')).toHaveValue(freshUser.email);
  });

  test('SESSION-LIFE-04: a different browser (new context) does not share the session', async ({ app, browser, freshUser }) => {
    await app.login.loginAs(freshUser);

    const other = await browser.newContext();
    const page2 = await other.newPage();
    await page2.goto('/profile');
    await expect(page2).toHaveURL(/\/login/);
    await other.close();
  });

  test('SESSION-LIFE-05: logout removes the cookie and all client session data', async ({ app, page, context, freshUser }) => {
    await app.login.loginAs(freshUser);
    await app.header.logout();

    expect(await getJwtCookie(context)).toBeUndefined();
    expect(await readLocalStorage(page, 'userInfo')).toBeNull();
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
  });

  test('SESSION-LIFE-06: protected API rejects requests without a session (401)', async () => {
    for (const url of ['/api/users/profile', '/api/orders/mine', '/api/users', '/api/orders']) {
      const res = await apiRequest('GET', url);
      expect.soft(res.status, url).toBe(401);
    }
  });
});
