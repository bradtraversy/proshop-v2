// SESSION-REPLAY: user-session based testing.
// 1. Record a real user session (every API request of a shopping workflow).
// 2. Replay the recorded requests with different session data:
//      original session   -> must behave like the original
//      no session         -> every protected request must get 401
//      another user       -> must not access the first user's resources
//      mutated body       -> server must not trust client-side values
// The recorded log is saved to reports/sessions/ as evidence.
import { test, expect } from '../../common/fixtures.js';
import { PRODUCTS, SHIPPING_ADDRESS, newUserData } from '../../common/test-data.js';
import { registerUserViaApi } from '../../common/api.js';
import { findOrdersByUser } from '../../common/db.js';
import {
  recordSession, saveSessionLog, loadSessionLog, getJwtCookie, loginForToken, apiRequest,
} from '../../common/session.js';

const PUBLIC = /^GET \/api\/(products|config)/; // requests that need no session

const LOG_NAME = 'recorded-shopping-session';

// REPLAY-01 writes the session log to disk; the replay tests read it back.
// (Playwright restarts the worker after a failure, so in-memory state would be lost.)
// Each replay test is independent: one failure does not skip the others.
test.describe('SESSION-REPLAY: Record & replay a user session', () => {
  let owner;       // user who recorded the session
  let ownerToken;
  let log = [];    // recorded requests

  test.beforeEach(({}, testInfo) => {
    if (testInfo.title.startsWith('SESSION-REPLAY-01')) return;
    const saved = loadSessionLog(LOG_NAME);
    test.skip(!saved, 'no recorded session (run SESSION-REPLAY-01 first)');
    ({ owner, ownerToken, log } = saved);
  });

  test('SESSION-REPLAY-01: record a shopping session (browse -> cart -> order -> profile)', async ({ app, page, context }) => {
    owner = newUserData('replay');
    owner._id = (await registerUserViaApi(owner))._id;

    await app.login.loginAs(owner);
    const rec = recordSession(page);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();
    await expect(app.order.heading).toContainText(orderId);
    await app.profile.goto();
    await expect(app.profile.orderRow(orderId)).toBeVisible();
    log = rec.stop();
    ownerToken = (await getJwtCookie(context)).value;

    const file = saveSessionLog(LOG_NAME, { owner, ownerToken, log });
    test.info().attachments.push({ name: 'session-log', path: file, contentType: 'application/json' });
    expect(log.some((e) => e.method === 'POST' && e.url === '/api/orders')).toBe(true);
  });

  test('SESSION-REPLAY-02: replay with the original session reproduces the same responses', async () => {
    const before = (await findOrdersByUser(owner._id)).length;
    for (const e of log.filter((x) => x.method === 'GET')) {
      const res = await apiRequest(e.method, e.url, { token: ownerToken });
      expect.soft(res.status, `${e.method} ${e.url}`).toBe(e.status);
    }
    // Replaying the order POST creates exactly one more order for the same user
    const post = log.find((x) => x.method === 'POST' && x.url === '/api/orders');
    expect((await apiRequest('POST', post.url, { token: ownerToken, data: post.body })).status).toBe(201);
    expect((await findOrdersByUser(owner._id)).length).toBe(before + 1);
  });

  test('SESSION-REPLAY-03: replay WITHOUT a session -> every protected request is refused', async () => {
    for (const e of log.filter((x) => !PUBLIC.test(`${x.method} ${x.url}`))) {
      const res = await apiRequest(e.method, e.url, { data: e.body });
      expect.soft(res.status, `${e.method} ${e.url}`).toBe(401);
    }
  });

  test('SESSION-REPLAY-04: replay with ANOTHER user\'s session cannot reach the owner\'s resources', async () => {
    const intruder = newUserData('intruder');
    await registerUserViaApi(intruder);
    const { token } = await loginForToken(intruder);

    // Requests that address the owner's specific resources (e.g. GET /api/orders/<id>)
    const ownerResources = log.filter((x) => x.method === 'GET' && /^\/api\/orders\/[a-f0-9]{24}$/.test(x.url));
    expect(ownerResources.length).toBeGreaterThan(0);
    for (const e of ownerResources) {
      const res = await apiRequest(e.method, e.url, { token });
      expect.soft([401, 403, 404], `${e.url} returned ${res.status}`).toContain(res.status);
    }

    // "mine" endpoints must answer with the intruder's own (empty) data
    const mine = await apiRequest('GET', '/api/orders/mine', { token });
    expect(mine.body).toEqual([]);
  });

  test('SESSION-REPLAY-05: replayed order with mutated price/user fields is priced from the DB and owned by the session user', async () => {
    const post = log.find((x) => x.method === 'POST' && x.url === '/api/orders');
    const mutated = structuredClone(post.body);
    mutated.orderItems[0].price = 0.01;
    mutated.user = '000000000000000000000000';
    mutated.totalPrice = 0.01;
    mutated.isPaid = true;

    const res = await apiRequest('POST', '/api/orders', { token: ownerToken, data: mutated });
    expect(res.status).toBe(201);
    expect(res.body.orderItems[0].price).toBe(PRODUCTS.mouse.price);
    expect(res.body.user).toBe(owner._id);
    expect(res.body.isPaid).toBe(false);
    expect(Number(res.body.totalPrice)).toBeGreaterThan(50);
  });
});
