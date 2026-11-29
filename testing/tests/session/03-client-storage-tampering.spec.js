// SESSION-STORE: mutated client-session data (localStorage).
// The React app decides what to SHOW from localStorage.userInfo, so a user can
// edit it. The server must still enforce every rule using the jwt cookie.
import { test, expect } from '../../common/fixtures.js';
import { SEEDED_USERS, PRODUCTS } from '../../common/test-data.js';
import { findProductByName, findOrderById, withDb } from '../../common/db.js';
import { readLocalStorage, writeLocalStorage } from '../../common/session.js';

test.describe('SESSION-STORE: Tampered client-side session data', () => {
  test('SESSION-STORE-01: normal user sets isAdmin=true in localStorage -> no admin data, logged out', async ({ app, page, freshUser }) => {
    await app.login.loginAs(freshUser);
    const info = await readLocalStorage(page, 'userInfo');
    await writeLocalStorage(page, 'userInfo', { ...info, isAdmin: true });

    // Watch what the admin API answers
    const usersApi = page.waitForResponse((r) => r.url().endsWith('/api/users'));
    await page.goto('/admin/userlist');
    expect((await usersApi).status()).toBe(401);

    // No user list is shown and the forged session is discarded
    await expect(page.getByText(SEEDED_USERS.admin.email)).toHaveCount(0);
    await expect(page).toHaveURL(/\/login/);
    expect(await readLocalStorage(page, 'userInfo')).toBeNull();
  });

  test('SESSION-STORE-02: forged admin session cannot create products (DB unchanged)', async ({ app, page, freshUser }) => {
    const countProducts = () => withDb((db) => db.collection('products').countDocuments());
    const before = await countProducts();

    await app.login.loginAs(freshUser);
    const info = await readLocalStorage(page, 'userInfo');
    await writeLocalStorage(page, 'userInfo', { ...info, isAdmin: true });
    await page.goto('/admin/productlist');

    // Call the create endpoint the way the admin screen would
    const status = await page.evaluate(async () => (await fetch('/api/products', { method: 'POST' })).status);
    expect(status).toBe(401);
    expect(await countProducts()).toBe(before);
  });

  test('SESSION-STORE-03: forged userInfo with NO cookie -> protected pages show no data', async ({ page }) => {
    await page.goto('/');
    await writeLocalStorage(page, 'userInfo', {
      _id: '000000000000000000000000', name: 'Ghost', email: 'ghost@test.com', isAdmin: true,
    });

    const ordersApi = page.waitForResponse((r) => r.url().includes('/api/orders/mine'));
    await page.goto('/profile');
    expect((await ordersApi).status()).toBe(401);
    await expect(page).toHaveURL(/\/login/);
    expect(await readLocalStorage(page, 'userInfo')).toBeNull();
  });

  test('SESSION-STORE-04: impersonation - userInfo switched to another user still shows OWN data', async ({ app, page, freshUser }) => {
    await app.login.loginAs(freshUser);
    // Pretend (client-side) to be John
    const john = await withDb((db) => db.collection('users').findOne({ email: SEEDED_USERS.john.email }));
    await writeLocalStorage(page, 'userInfo', {
      _id: john._id.toString(), name: john.name, email: john.email, isAdmin: false,
    });

    // Server identifies the user by cookie, so the profile API returns the real user
    const profile = await page.evaluate(async () => (await fetch('/api/users/profile')).json());
    expect(profile.email).toBe(freshUser.email);
  });

  test('SESSION-STORE-05: tampered cart price in localStorage is not charged (server uses DB price)', async ({ app, page, freshUser }) => {
    const dbProduct = await findProductByName(PRODUCTS.ps5.name);

    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.ps5.name);
    await app.product.addToCart(1);

    // Change the cart price to $1 directly in the client session
    const cart = await readLocalStorage(page, 'cart');
    cart.cartItems[0].price = 1;
    cart.itemsPrice = '1.00'; cart.taxPrice = '0.15'; cart.shippingPrice = '10.00'; cart.totalPrice = '11.15';
    await writeLocalStorage(page, 'cart', cart);
    await page.reload();

    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping({ address: 'x', city: 'y', postalCode: '1', country: 'z' });
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();

    const order = await findOrderById(orderId);
    expect(order.orderItems[0].price).toBe(dbProduct.price);
    expect(order.totalPrice).toBeGreaterThan(400);
  });
});
