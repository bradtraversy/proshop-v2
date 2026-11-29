// Page Object Model registry: one object per screen of the application.
// Tests use `app.<page>` (see common/fixtures.js) instead of raw selectors,
// so a UI change only needs fixing in one place.
import { expect } from '@playwright/test';
import { Header } from './Header.js';
import { LoginPage, RegisterPage } from './AuthPages.js';
import {
  HomePage, ProductPage, CartPage, CheckoutPage, OrderPage, ProfilePage,
} from './ShopPages.js';
import {
  AdminProductListPage, AdminProductEditPage, AdminOrderListPage,
  AdminUserListPage, AdminUserEditPage,
} from './admin/AdminPages.js';

export class Pages {
  constructor(page) {
    this.page = page;
    this.header = new Header(page);
    this.login = new LoginPage(page);
    this.register = new RegisterPage(page);
    this.home = new HomePage(page);
    this.product = new ProductPage(page);
    this.cart = new CartPage(page);
    this.checkout = new CheckoutPage(page);
    this.order = new OrderPage(page);
    this.profile = new ProfilePage(page);
    this.adminProducts = new AdminProductListPage(page);
    this.adminProductEdit = new AdminProductEditPage(page);
    this.adminOrders = new AdminOrderListPage(page);
    this.adminUsers = new AdminUserListPage(page);
    this.adminUserEdit = new AdminUserEditPage(page);
  }

  /** react-toastify notification containing `text`. */
  toast(text) {
    return this.page.locator('.Toastify__toast').filter({ hasText: text });
  }

  async expectToast(text) {
    await expect(this.toast(text)).toBeVisible();
  }
}
