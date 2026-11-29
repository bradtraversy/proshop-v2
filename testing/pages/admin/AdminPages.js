import { expect } from '@playwright/test';

/** /admin/productlist */
export class AdminProductListPage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Products' });
    this.createButton = page.getByRole('button', { name: 'Create Product' });
    this.rows = page.locator('table tbody tr');
  }

  async goto() {
    await this.page.goto('/admin/productlist');
    await expect(this.heading).toBeVisible();
  }

  /** Clicks "Create Product", accepts the confirm() dialog, returns the new product id. */
  async createProduct() {
    this.page.once('dialog', (d) => d.accept());
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => r.url().endsWith('/api/products') && r.request().method() === 'POST'
      ),
      this.createButton.click(),
    ]);
    expect(response.status()).toBe(201);
    return (await response.json())._id;
  }

  /** The list shows 8 products per page; newly created products are on the last page. */
  async gotoLastPage() {
    await this.goto();
    await expect(this.rows.first()).toBeVisible();
    const pageCount = await this.page.locator('.pagination .page-item').count();
    if (pageCount > 1) {
      await this.page.goto(`/admin/productlist/${pageCount}`);
      await expect(this.rows.first()).toBeVisible();
    }
  }

  row(text) {
    return this.rows.filter({ hasText: text });
  }

  /** Deletes the product in the row containing `text`, accepting the confirm() dialog. */
  async deleteProduct(text) {
    this.page.once('dialog', (d) => d.accept());
    await this.row(text).locator('button.btn-danger').click();
  }
}

/** /admin/product/:id/edit */
export class AdminProductEditPage {
  constructor(page) {
    this.page = page;
    this.name = page.getByLabel('Name');
    this.price = page.getByLabel('Price');
    this.image = page.getByPlaceholder('Enter image url');
    this.brand = page.getByLabel('Brand');
    this.countInStock = page.getByLabel('Count In Stock');
    this.category = page.getByLabel('Category');
    this.description = page.getByLabel('Description');
    this.updateButton = page.getByRole('button', { name: 'Update' });
  }

  async goto(productId) {
    await this.page.goto(`/admin/product/${productId}/edit`);
    await expect(this.page.getByRole('heading', { name: 'Edit Product' })).toBeVisible();
    // Wait until the form is populated from the API before typing into it.
    await expect(this.name).not.toHaveValue('');
  }

  async fill(product) {
    for (const [field, value] of Object.entries(product)) {
      await this[field].fill(String(value));
    }
  }

  async save() {
    await this.updateButton.click();
  }
}

/** /admin/orderlist */
export class AdminOrderListPage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Orders' });
    this.rows = page.locator('table tbody tr');
  }

  async goto() {
    await this.page.goto('/admin/orderlist');
    await expect(this.heading).toBeVisible();
  }

  row(orderId) {
    return this.rows.filter({ hasText: orderId });
  }
}

/** /admin/userlist */
export class AdminUserListPage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Users' });
    this.rows = page.locator('table tbody tr');
  }

  async goto() {
    await this.page.goto('/admin/userlist');
    await expect(this.heading).toBeVisible();
  }

  row(text) {
    return this.rows.filter({ hasText: text });
  }

  async deleteUser(email) {
    this.page.once('dialog', (d) => d.accept());
    await this.row(email).locator('button.btn-danger').click();
  }
}

/** /admin/user/:id/edit */
export class AdminUserEditPage {
  constructor(page) {
    this.page = page;
    this.name = page.getByLabel('Name');
    this.email = page.getByLabel('Email Address');
    this.isAdmin = page.getByLabel('Is Admin');
    this.updateButton = page.getByRole('button', { name: 'Update' });
  }

  async goto(userId) {
    await this.page.goto(`/admin/user/${userId}/edit`);
    await expect(this.page.getByRole('heading', { name: 'Edit User' })).toBeVisible();
    await expect(this.email).not.toHaveValue('');
  }
}
