// E2E workflow: browsing the catalogue, search and cart management.
import { test, expect } from '../../common/fixtures.js';
import { PRODUCTS } from '../../common/test-data.js';

test.describe('E2E-SHOP: Browse, search & cart', () => {
  test('E2E-SHOP-01: home page lists products and opens a product detail page', async ({ app, page }) => {
    await app.home.goto();
    await expect(app.home.heading).toBeVisible();
    await expect(app.home.productCard(PRODUCTS.airpods.name)).toBeVisible();

    await app.home.openProduct(PRODUCTS.airpods.name);
    await expect(app.product.title).toHaveText(PRODUCTS.airpods.name);
    await expect(page.getByText(`$${PRODUCTS.airpods.price}`).first()).toBeVisible();
    await expect(app.product.status).toContainText('In Stock');
  });

  test('E2E-SHOP-02: searching by keyword shows only matching products', async ({ app, page }) => {
    await app.home.goto();
    await app.header.search('iphone');

    await expect(page).toHaveURL(/\/search\/iphone/);
    await expect(app.home.productCard(PRODUCTS.iphone.name)).toBeVisible();
    await expect(app.home.productCard(PRODUCTS.airpods.name)).toHaveCount(0);
  });

  test('E2E-SHOP-03: out-of-stock product cannot be added to the cart', async ({ app }) => {
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.echo.name);

    await expect(app.product.status).toContainText('Out Of Stock');
    await expect(app.product.addToCartButton).toBeDisabled();
  });

  test('E2E-SHOP-04: add items to cart, change quantity, remove an item', async ({ app }) => {
    // Add 2 x Airpods
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.airpods.name);
    await app.product.addToCart(2);
    await expect(app.cart.item(PRODUCTS.airpods.name)).toBeVisible();
    await expect(app.cart.subtotal).toHaveText('Subtotal (2) items');

    // Add 1 x Mouse
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(1);
    await expect(app.cart.subtotal).toHaveText('Subtotal (3) items');

    // Change Airpods quantity to 3 -> 4 items, $319.96
    await app.cart.setQty(PRODUCTS.airpods.name, 3);
    await expect(app.cart.subtotal).toHaveText('Subtotal (4) items');
    const expected = (3 * PRODUCTS.airpods.price + PRODUCTS.mouse.price).toFixed(2);
    await expect(app.cart.subtotal.locator('..')).toContainText(`$${expected}`);

    // Remove the mouse
    await app.cart.remove(PRODUCTS.mouse.name);
    await expect(app.cart.item(PRODUCTS.mouse.name)).toHaveCount(0);
    await expect(app.cart.subtotal).toHaveText('Subtotal (3) items');
  });

  test('E2E-SHOP-05: cart survives a page reload (persisted in the browser)', async ({ app, page }) => {
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.ps5.name);
    await app.product.addToCart(1);

    await page.reload();
    await expect(app.cart.item(PRODUCTS.ps5.name)).toBeVisible();
  });

  test('E2E-SHOP-06: guest checking out is asked to log in first', async ({ app, page }) => {
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.addToCart(1);
    await app.cart.proceedToCheckout();

    await expect(page).toHaveURL(/\/login\?redirect=\/shipping/);
  });
});
