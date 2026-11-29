// SESSION-TOKEN: mutated server-session data (the jwt cookie).
// Each test builds a modified token and checks the server rejects it and the
// UI ends the session cleanly.
import { test, expect } from '../../common/fixtures.js';
import { SEEDED_USERS } from '../../common/test-data.js';
import { JWT_SECRET } from '../../common/config.js';
import { findUserByEmail } from '../../common/db.js';
import { loginForToken, apiRequest, setJwtCookie, getJwtCookie, readLocalStorage } from '../../common/session.js';
import { signJwt, tamperPayload, unsignedJwt, corruptSignature, nowSeconds } from '../../common/jwt.js';

test.describe('SESSION-TOKEN: Tampered / forged session tokens', () => {
  let john;   // valid token for a normal user
  let adminId;

  test.beforeAll(async () => {
    john = await loginForToken(SEEDED_USERS.john);
    adminId = (await findUserByEmail(SEEDED_USERS.admin.email))._id.toString();
  });

  test('SESSION-TOKEN-01: valid token is accepted (control case)', async () => {
    const res = await apiRequest('GET', '/api/users/profile', { token: john.token });
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(SEEDED_USERS.john.email);
  });

  test('SESSION-TOKEN-02: token with a corrupted signature is rejected', async () => {
    const res = await apiRequest('GET', '/api/users/profile', { token: corruptSignature(john.token) });
    expect(res.status).toBe(401);
  });

  test('SESSION-TOKEN-03: payload changed to the admin id (signature not updated) is rejected', async () => {
    const forged = tamperPayload(john.token, { userId: adminId });
    const res = await apiRequest('GET', '/api/users', { token: forged });
    expect(res.status).toBe(401);
  });

  test('SESSION-TOKEN-04: token signed with a different secret is rejected', async () => {
    const forged = signJwt({ userId: adminId, iat: nowSeconds(), exp: nowSeconds() + 3600 }, 'not-the-real-secret');
    const res = await apiRequest('GET', '/api/users', { token: forged });
    expect(res.status).toBe(401);
  });

  test('SESSION-TOKEN-05: unsigned token (alg "none") is rejected', async () => {
    const forged = unsignedJwt({ userId: adminId, iat: nowSeconds(), exp: nowSeconds() + 3600 });
    const res = await apiRequest('GET', '/api/users', { token: forged });
    expect(res.status).toBe(401);
  });

  test('SESSION-TOKEN-06: expired token is rejected', async () => {
    test.skip(!JWT_SECRET, 'JWT_SECRET not available in ../.env');
    const expired = signJwt({ userId: john.user._id, iat: nowSeconds() - 7200, exp: nowSeconds() - 3600 }, JWT_SECRET);
    const res = await apiRequest('GET', '/api/users/profile', { token: expired });
    expect(res.status).toBe(401);
  });

  test('SESSION-TOKEN-07: garbage / empty cookie values are rejected with 401', async () => {
    for (const token of ['abc', 'a.b.c', 'null', '%00']) {
      const res = await apiRequest('GET', '/api/users/profile', { token });
      expect.soft(res.status, `token "${token}"`).toBe(401);
    }
  });

  test('SESSION-TOKEN-08: UI logs the user out when its cookie is replaced by a tampered one', async ({ app, page, context, freshUser }) => {
    await app.login.loginAs(freshUser);
    const cookie = await getJwtCookie(context);
    await setJwtCookie(context, corruptSignature(cookie.value));

    // Any protected request now returns 401 -> app must clear the client session
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
    await app.header.expectLoggedOut();
    expect(await readLocalStorage(page, 'userInfo')).toBeNull();
  });
});
