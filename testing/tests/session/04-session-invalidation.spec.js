// SESSION-INVALID: is an old session still usable after events that should end it?
// A captured session (the jwt) is replayed after logout, password change,
// account deletion and role change.
import { test, expect } from '../../common/fixtures.js';
import { SEEDED_USERS } from '../../common/test-data.js';
import { loginForToken, apiRequest, getJwtCookie } from '../../common/session.js';

test.describe('SESSION-INVALID: Session invalidation', () => {
  test('SESSION-INVALID-01: session token captured before logout no longer works after logout', async ({ app, context, freshUser }) => {
    await app.login.loginAs(freshUser);
    const captured = (await getJwtCookie(context)).value; // e.g. stolen / left on a shared PC
    await app.header.logout();

    const replay = await apiRequest('GET', '/api/users/profile', { token: captured });
    expect(replay.status, 'replayed token after logout').toBe(401);
  });

  test('SESSION-INVALID-02: existing sessions end when the user changes their password', async ({ app, freshUser }) => {
    const oldSession = await loginForToken(freshUser);   // e.g. session on another device

    await app.login.loginAs(freshUser);
    await app.profile.goto();
    await app.profile.update({ password: 'Chang3d!Pass' });
    await app.expectToast('Profile updated successfully');

    const replay = await apiRequest('GET', '/api/users/profile', { token: oldSession.token });
    expect(replay.status, 'old device session after password change').toBe(401);
  });

  test('SESSION-INVALID-03: session of a deleted account is rejected with 401', async ({ freshUser }) => {
    const { token } = await loginForToken(freshUser);
    const admin = await loginForToken(SEEDED_USERS.admin);
    const del = await apiRequest('DELETE', `/api/users/${freshUser._id}`, { token: admin.token });
    expect(del.status).toBe(200);

    const replay = await apiRequest('GET', '/api/users/profile', { token });
    expect(replay.status, 'deleted user session').toBe(401);
  });

  test('SESSION-INVALID-04: deleted user still "logged in" in the browser is logged out on next action', async ({ app, page, freshUser }) => {
    await app.login.loginAs(freshUser);
    const admin = await loginForToken(SEEDED_USERS.admin);
    await apiRequest('DELETE', `/api/users/${freshUser._id}`, { token: admin.token });

    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
    await app.header.expectLoggedOut();
  });

  test('SESSION-INVALID-05: demoted admin loses admin API access immediately (same session)', async ({ freshUser }) => {
    const admin = await loginForToken(SEEDED_USERS.admin);
    // promote, then log the user in, then demote
    await apiRequest('PUT', `/api/users/${freshUser._id}`, { token: admin.token, data: { isAdmin: true } });
    const { token } = await loginForToken(freshUser);
    expect((await apiRequest('GET', '/api/users', { token })).status).toBe(200);

    await apiRequest('PUT', `/api/users/${freshUser._id}`, { token: admin.token, data: { isAdmin: false } });
    expect((await apiRequest('GET', '/api/users', { token })).status).toBe(401);
  });
});
