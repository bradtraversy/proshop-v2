// E2E workflow (critical path): cart -> shipping -> payment -> place order.
// Every order is verified in the database, including the price calculation.
import { test, expect } from '../../common/fixtures.js';
import { PRODUCTS, SHIPPING_ADDRESS, expectedPrices } from '../../common/test-data.js';
import { findOrderById, findProductByName } from '../../common/db.js';

test.describe('E2E-ORDER: Checkout & order placement', () => {
  test('E2E-ORDER-01: guest adds to cart, logs in at checkout and places an order (stored in DB)', async ({ app, page, freshUser }) => {
    // Guest builds the cart
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.airpods.name);
    await app.product.addToCart(2);
    await app.cart.proceedToCheckout();

    // Logs in and is redirected back into checkout
    await expect(page).toHaveURL(/\/login\?redirect=\/shipping/);
    await app.login.login(freshUser.email, freshUser.password);

    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();

    // UI: order page shows the new order as unpaid and undelivered
    await expect(app.order.heading).toContainText(orderId);
    await expect(app.order.notPaid).toBeVisible();
    await expect(app.order.notDelivered).toBeVisible();

    // DB: order stored for this user with the right items and address
    const order = await findOrderById(orderId);
    expect(order).not.toBeNull();
    expect(order.user.toString()).toBe(freshUser._id);
    expect(order.orderItems).toHaveLength(1);
    expect(order.orderItems[0]).toMatchObject({ name: PRODUCTS.airpods.name, qty: 2 });
    expect(order.shippingAddress).toMatchObject(SHIPPING_ADDRESS);
    expect(order.paymentMethod).toBe('PayPal');
    expect(order.isPaid).toBe(false);
    expect(order.isDelivered).toBe(false);
  });

  test('E2E-ORDER-02: order above $100 gets free shipping and 15% tax (UI and DB agree)', async ({ app, freshUser }) => {
    const items = [{ ...PRODUCTS.airpods, qty: 2 }]; // $179.98
    const expected = expectedPrices(items);

    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.airpods.name);
    await app.product.addToCart(2);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();

    await expect(app.checkout.summaryRow('Shipping')).toContainText(`$${expected.shippingPrice}`);
    await expect(app.checkout.summaryRow('Total')).toContainText(`$${expected.totalPrice}`);

    const orderId = await app.checkout.placeOrder();
    const order = await findOrderById(orderId);
    expect(order.itemsPrice).toBeCloseTo(Number(expected.itemsPrice), 2);
    expect(order.shippingPrice).toBe(0);
    expect(order.taxPrice).toBeCloseTo(Number(expected.taxPrice), 2);
    expect(order.totalPrice).toBeCloseTo(Number(expected.totalPrice), 2);
  });

  test('E2E-ORDER-03: order of $100 or less is charged $10 shipping (boundary: $99.98)', async ({ app, freshUser }) => {
    const items = [{ ...PRODUCTS.mouse, qty: 2 }]; // $99.98 -> just below the threshold
    const expected = expectedPrices(items);

    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(2);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();

    const shownShipping = await app.order.summaryRow('Shipping').innerText();
    expect(Number(shownShipping.replace(/[^0-9.]/g, ''))).toBe(Number(expected.shippingPrice));
    const order = await findOrderById(orderId);
    expect(order.shippingPrice).toBe(10);
    expect(order.totalPrice).toBeCloseTo(Number(expected.totalPrice), 2);
  });

  // Prices on the "Place Order" screen are shown as $10.00 / $27.00; after the
  // order is placed, the order screen should show the same amounts the same way.
  test('E2E-ORDER-08: order page shows the same price breakdown as the Place Order page', async ({ app, freshUser }) => {
    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(2);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();

    const labels = ['Items', 'Shipping', 'Tax', 'Total'];
    const before = {};
    for (const l of labels) before[l] = await app.checkout.summaryRow(l).textContent();

    await app.checkout.placeOrder();
    for (const l of labels) {
      await expect.soft(app.order.summaryRow(l), `${l} row`).toHaveText(before[l]);
    }
  });

  test('E2E-ORDER-04: multi-item order is stored with every item', async ({ app, freshUser }) => {
    await app.login.loginAs(freshUser);
    for (const p of [PRODUCTS.ps5, PRODUCTS.mouse]) {
      await app.home.goto();
      await app.home.openProduct(p.name);
      await app.product.addToCart(1);
    }
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();

    const order = await findOrderById(orderId);
    expect(order.orderItems.map((i) => i.name).sort()).toEqual(
      [PRODUCTS.mouse.name, PRODUCTS.ps5.name].sort()
    );
  });

  test('E2E-ORDER-05: cart is emptied after the order is placed', async ({ app, freshUser }) => {
    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    await app.checkout.placeOrder();

    await app.cart.goto();
    await expect(app.cart.emptyMessage).toBeVisible();
  });

  test('E2E-ORDER-06: placed order appears in the user\'s profile order history', async ({ app, freshUser }) => {
    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();

    await app.header.openProfile();
    await expect(app.profile.orderRow(orderId)).toBeVisible();
  });

  // Business rule expected of any shop: buying an item reduces its stock.
  test('E2E-ORDER-07: placing an order reduces the product\'s stock in the DB', async ({ app, freshUser }) => {
    const before = (await findProductByName(PRODUCTS.iphone.name)).countInStock;

    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.iphone.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    await app.checkout.placeOrder();

    const after = (await findProductByName(PRODUCTS.iphone.name)).countInStock;
    expect(after, 'countInStock should drop by the ordered quantity').toBe(before - 1);
  });
});
