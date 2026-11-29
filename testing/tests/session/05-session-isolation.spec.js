// SESSION-ISO: one user's session must never expose another user's data —
// neither on the server (swapping session tokens) nor in a shared browser.
import { test, expect } from '../../common/fixtures.js';
import { PRODUCTS, SHIPPING_ADDRESS, newUserData } from '../../common/test-data.js';
import { registerUserViaApi } from '../../common/api.js';
import { findProductByName } from '../../common/db.js';
import { loginForToken, apiRequest, readLocalStorage } from '../../common/session.js';

/** Places an order for the given session through the API; returns its id. */
async function placeOrderAs(token) {
  const p = await findProductByName(PRODUCTS.mouse.name);
  const res = await apiRequest('POST', '/api/orders', {
    token,
    data: {
      orderItems: [{ _id: p._id.toString(), name: p.name, image: p.image, price: p.price, qty: 1 }],
      shippingAddress: SHIPPING_ADDRESS,
      paymentMethod: 'PayPal',
    },
  });
  expect(res.status).toBe(201);
  return res.body._id;
}

test.describe('SESSION-ISO: Session isolation between users', () => {
  test('SESSION-ISO-01: user B\'s session cannot read user A\'s order via the API', async ({ freshUser }) => {
    const userB = newUserData('other');
    await registerUserViaApi(userB);
    const a = await loginForToken(freshUser);
    const b = await loginForToken(userB);
    const orderId = await placeOrderAs(a.token);

    const res = await apiRequest('GET', `/api/orders/${orderId}`, { token: b.token });
    expect([401, 403, 404], `status ${res.status}; leaked: ${JSON.stringify(res.body?.user)}`).toContain(res.status);
  });

  test('SESSION-ISO-02: user B opening user A\'s order URL in the UI sees none of A\'s data', async ({ app, page, freshUser }) => {
    const userB = newUserData('other');
    await registerUserViaApi(userB);
    const a = await loginForToken(freshUser);
    const orderId = await placeOrderAs(a.token);

    await app.login.loginAs(userB);
    await app.order.goto(orderId);
    await expect(page.getByText(freshUser.email)).toHaveCount(0);
    await expect(page.getByText(SHIPPING_ADDRESS.address, { exact: false })).toHaveCount(0);
  });

  test('SESSION-ISO-03: "My Orders" only lists orders of the session owner', async ({ freshUser }) => {
    const userB = newUserData('other');
    await registerUserViaApi(userB);
    const a = await loginForToken(freshUser);
    const b = await loginForToken(userB);
    const orderA = await placeOrderAs(a.token);

    const mine = await apiRequest('GET', '/api/orders/mine', { token: b.token });
    expect(mine.status).toBe(200);
    expect(mine.body.map((o) => o._id)).not.toContain(orderA);
  });

  test('SESSION-ISO-04: next user on the same browser does not inherit the previous user\'s cart/address', async ({ app, page, freshUser }) => {
    const userB = newUserData('next');
    await registerUserViaApi(userB);

    // User A fills a cart and shipping address, then reloads (normal browsing)
    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.camera.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await page.reload();

    // A logs out, B logs in on the same browser
    await app.header.logout();
    await app.login.login(userB.email, userB.password);
    await app.header.expectLoggedInAs(userB.name);

    // B must start with an empty cart and no saved address
    await app.cart.goto();
    await expect.soft(app.cart.item(PRODUCTS.camera.name), 'A\'s cart item visible to B').toHaveCount(0);
    await page.goto('/shipping');
    await expect.soft(app.checkout.address, 'A\'s address prefilled for B').toHaveValue('');
  });

  test('SESSION-ISO-05: logout in one tab ends the session in the other tab', async ({ app, context, freshUser }) => {
    await app.login.loginAs(freshUser);
    const tab2 = await context.newPage();
    await tab2.goto('/profile');
    await expect(tab2.locator('#username')).toHaveText(freshUser.name);

    await app.header.logout(); // in tab 1

    // Tab 2 still shows the old UI until it talks to the server; then it must log out
    await tab2.reload();
    await expect(tab2).toHaveURL(/\/login/);
    expect(await readLocalStorage(tab2, 'userInfo')).toBeNull();
  });
});
