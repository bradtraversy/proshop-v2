// E2E workflow: admin creates, edits and deletes products (database updates).
import { test, expect } from '../../common/fixtures.js';
import { SEEDED_USERS, uid } from '../../common/test-data.js';
import { findProductById } from '../../common/db.js';

test.describe('E2E-ADMIN-PRODUCT: Product management', () => {
  test.beforeEach(async ({ app }) => {
    await app.login.loginAs(SEEDED_USERS.admin);
  });

  test('E2E-ADMIN-PRODUCT-01: admin creates a product; a sample record appears in the DB', async ({ app }) => {
    await app.adminProducts.goto();
    const id = await app.adminProducts.createProduct();

    const product = await findProductById(id);
    expect(product).toMatchObject({ name: 'Sample name', price: 0, countInStock: 0 });
  });

  test('E2E-ADMIN-PRODUCT-02: admin edits a product; changes are saved and visible to shoppers', async ({ app, page }) => {
    const details = {
      name: `Test Keyboard ${uid()}`,
      price: 74.5,
      brand: 'Keychron',
      countInStock: 12,
      category: 'Electronics',
      description: 'Mechanical keyboard created by an automated test',
    };

    await app.adminProducts.goto();
    const id = await app.adminProducts.createProduct();
    await app.adminProductEdit.goto(id);
    await app.adminProductEdit.fill(details);
    await app.adminProductEdit.save();

    // UI: success message, back on the product list
    await app.expectToast('Product updated');
    await expect(page).toHaveURL(/\/admin\/productlist/);

    // DB: every field persisted
    const product = await findProductById(id);
    expect(product).toMatchObject(details);

    // Shopper view: product page shows the new details
    await app.product.gotoById(id);
    await expect(app.product.title).toHaveText(details.name);
    await expect(app.product.status).toContainText('In Stock');
  });

  test('E2E-ADMIN-PRODUCT-03: admin deletes a product; it is removed from the DB', async ({ app }) => {
    const name = `To Delete ${uid()}`;

    await app.adminProducts.goto();
    const id = await app.adminProducts.createProduct();
    await app.adminProductEdit.goto(id);
    await app.adminProductEdit.fill({ name });
    await app.adminProductEdit.save();
    await app.expectToast('Product updated');

    // The list is paginated and new products are added at the end.
    await app.adminProducts.gotoLastPage();
    await expect(app.adminProducts.row(id)).toBeVisible();
    await app.adminProducts.deleteProduct(id);

    await expect(app.adminProducts.row(id)).toHaveCount(0);
    expect(await findProductById(id)).toBeNull();
  });
});
