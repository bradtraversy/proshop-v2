// E2E workflow (critical path across two roles):
// customer places an order -> payment -> admin marks it delivered -> customer sees it.
import { test, expect } from '../../common/fixtures.js';
import { PRODUCTS, SEEDED_USERS, SHIPPING_ADDRESS } from '../../common/test-data.js';
import { findOrderById, markOrderPaid } from '../../common/db.js';

test.describe('E2E-ADMIN-ORDER: Order fulfilment', () => {
  test('E2E-ADMIN-ORDER-01: full order lifecycle from purchase to delivery', async ({ app, freshUser }) => {
    // 1. Customer places an order
    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.camera.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();
    await expect(app.order.markDeliveredButton).toHaveCount(0); // customers can't deliver
    await app.header.logout();

    // 2. Payment (PayPal is a third-party service -> simulated, see common/db.js)
    await markOrderPaid(orderId);

    // 3. Admin finds the order in the order list and marks it delivered
    await app.login.loginAs(SEEDED_USERS.admin);
    await app.adminOrders.goto();
    const row = app.adminOrders.row(orderId);
    await expect(row).toContainText(freshUser.name);
    await row.getByRole('button', { name: 'Details' }).click();

    await expect(app.order.paid).toBeVisible();
    await expect(app.order.notDelivered).toBeVisible();
    await app.order.markDeliveredButton.click();
    await expect(app.order.delivered).toBeVisible();
    await expect(app.order.markDeliveredButton).toHaveCount(0);

    // DB: delivery recorded
    const order = await findOrderById(orderId);
    expect(order.isDelivered).toBe(true);
    expect(order.deliveredAt).toBeInstanceOf(Date);
    await app.header.logout();

    // 4. Customer sees the order as delivered
    await app.login.loginAs(freshUser);
    await app.order.goto(orderId);
    await expect(app.order.delivered).toBeVisible();
  });

  test('E2E-ADMIN-ORDER-02: unpaid order cannot be marked as delivered', async ({ app, freshUser }) => {
    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();
    await app.checkout.fillShipping(SHIPPING_ADDRESS);
    await app.checkout.choosePayment();
    const orderId = await app.checkout.placeOrder();
    await app.header.logout();

    await app.login.loginAs(SEEDED_USERS.admin);
    await app.order.goto(orderId);
    await expect(app.order.notPaid).toBeVisible();
    await expect(app.order.markDeliveredButton).toHaveCount(0);
  });
});
