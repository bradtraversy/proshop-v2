import { expect } from '@playwright/test';

/** / and /search/:keyword */
export class HomePage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Latest Products' });
    this.productCards = page.locator('.card');
  }

  async goto() {
    await this.page.goto('/');
  }

  productCard(name) {
    return this.productCards.filter({ hasText: name });
  }

  async openProduct(name) {
    await this.productCard(name).first().getByRole('link').first().click();
    await expect(this.page).toHaveURL(/\/product\//);
  }
}

/** /product/:id */
export class ProductPage {
  constructor(page) {
    this.page = page;
    this.title = page.locator('h3').first();
    this.status = page.locator('.card .list-group-item').filter({ hasText: 'Status:' });
    this.qtySelect = page.locator('.card select');
    this.addToCartButton = page.getByRole('button', { name: 'Add To Cart' });
    // Review form (only shown when logged in)
    this.ratingSelect = page.locator('#rating');
    this.commentInput = page.locator('#comment');
    this.submitReviewButton = page.getByRole('button', { name: 'Submit' });
    this.reviewsSection = page.locator('.review');
  }

  async gotoById(id) {
    await this.page.goto(`/product/${id}`);
  }

  async addToCart(qty = 1) {
    if (qty > 1) await this.qtySelect.selectOption(String(qty));
    await this.addToCartButton.click();
    await expect(this.page).toHaveURL(/\/cart/);
  }

  async writeReview(rating, comment) {
    await this.ratingSelect.selectOption(String(rating));
    await this.commentInput.fill(comment);
    await this.submitReviewButton.click();
  }
}

/** /cart */
export class CartPage {
  constructor(page) {
    this.page = page;
    this.items = page.locator('.list-group-flush').first().locator('.list-group-item');
    this.subtotal = page.getByRole('heading', { name: /Subtotal/ });
    this.checkoutButton = page.getByRole('button', { name: 'Proceed To Checkout' });
    this.emptyMessage = page.getByText('Your cart is empty');
  }

  async goto() {
    await this.page.goto('/cart');
  }

  item(name) {
    return this.items.filter({ hasText: name });
  }

  async setQty(name, qty) {
    await this.item(name).locator('select').selectOption(String(qty));
  }

  async remove(name) {
    await this.item(name).locator('button').click();
  }

  async proceedToCheckout() {
    await this.checkoutButton.click();
  }
}

/** /shipping -> /payment -> /placeorder */
export class CheckoutPage {
  constructor(page) {
    this.page = page;
    this.address = page.getByLabel('Address');
    this.city = page.getByLabel('City');
    this.postalCode = page.getByLabel('Postal Code');
    this.country = page.getByLabel('Country');
    this.continueButton = page.getByRole('button', { name: 'Continue' });
    this.paypalRadio = page.getByLabel('PayPal or Credit Card');
    this.placeOrderButton = page.getByRole('button', { name: 'Place Order' });
    this.summary = page.locator('.card');
  }

  async fillShipping({ address, city, postalCode, country }) {
    await expect(this.page).toHaveURL(/\/shipping/);
    await expect(this.page.getByRole('heading', { name: 'Shipping' })).toBeVisible();
    // After a login redirect the app navigates to /shipping twice, which can
    // re-mount the form and wipe what was typed. Re-fill until values stick.
    await expect(async () => {
      await this.address.fill(address);
      await this.city.fill(city);
      await this.postalCode.fill(postalCode);
      await this.country.fill(country);
      await expect(this.address).toHaveValue(address, { timeout: 500 });
    }).toPass({ timeout: 10_000 });
    await this.continueButton.click();
  }

  async choosePayment() {
    await expect(this.page).toHaveURL(/\/payment/);
    await expect(this.paypalRadio).toBeChecked();
    await this.continueButton.click();
  }

  /** Clicks Place Order and returns the new order's id (taken from the URL). */
  async placeOrder() {
    await expect(this.page).toHaveURL(/\/placeorder/);
    await this.placeOrderButton.click();
    await expect(this.page).toHaveURL(/\/order\/[a-f0-9]{24}$/);
    return this.page.url().split('/order/')[1];
  }

  summaryRow(label) {
    return this.summary.locator('.row').filter({ has: this.page.getByText(label, { exact: true }) });
  }
}

/** /order/:id */
export class OrderPage {
  constructor(page) {
    this.page = page;
    this.heading = page.getByRole('heading', { level: 1 });
    this.notDelivered = page.getByText('Not Delivered');
    this.delivered = page.getByText(/^Delivered on/);
    this.notPaid = page.getByText('Not Paid');
    this.paid = page.getByText(/^Paid on/);
    this.markDeliveredButton = page.getByRole('button', { name: 'Mark As Delivered' });
    this.summary = page.locator('.card');
  }

  async goto(orderId) {
    await this.page.goto(`/order/${orderId}`);
  }

  summaryRow(label) {
    return this.summary.locator('.row').filter({ has: this.page.getByText(label, { exact: true }) });
  }
}

/** /profile */
export class ProfilePage {
  constructor(page) {
    this.page = page;
    this.name = page.getByLabel('Name');
    this.email = page.getByLabel('Email Address');
    this.password = page.getByLabel('Password', { exact: true });
    this.confirmPassword = page.getByLabel('Confirm Password');
    this.updateButton = page.getByRole('button', { name: 'Update' });
    this.ordersTable = page.locator('table');
  }

  async goto() {
    await this.page.goto('/profile');
  }

  async update({ name, email, password, confirmPassword = password }) {
    if (name !== undefined) await this.name.fill(name);
    if (email !== undefined) await this.email.fill(email);
    if (password !== undefined) {
      await this.password.fill(password);
      await this.confirmPassword.fill(confirmPassword);
    }
    await this.updateButton.click();
  }

  orderRow(orderId) {
    return this.ordersTable.locator('tbody tr').filter({ hasText: orderId });
  }
}
