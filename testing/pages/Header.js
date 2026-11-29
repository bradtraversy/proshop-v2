import { expect } from '@playwright/test';

/** Top navigation bar (present on every screen). */
export class Header {
  constructor(page) {
    this.page = page;
    this.signInLink = page.getByRole('link', { name: 'Sign In' });
    this.cartLink = page.getByRole('link', { name: /Cart/ });
    this.userMenu = page.locator('#username');
    this.adminMenu = page.locator('#adminmenu');
    this.searchInput = page.getByPlaceholder('Search Products...');
    this.searchButton = page.getByRole('button', { name: 'Search' });
  }

  async expectLoggedInAs(name) {
    await expect(this.userMenu).toHaveText(name);
  }

  async expectLoggedOut() {
    await expect(this.signInLink).toBeVisible();
    await expect(this.userMenu).toHaveCount(0);
  }

  async logout() {
    await this.userMenu.click();
    await this.page.locator('.dropdown-menu').getByText('Logout', { exact: true }).click();
    await expect(this.page).toHaveURL(/\/login/);
  }

  async openProfile() {
    await this.userMenu.click();
    await this.page.locator('.dropdown-menu').getByText('Profile', { exact: true }).click();
  }

  async search(keyword) {
    await this.searchInput.fill(keyword);
    await this.searchButton.click();
  }

  async openAdminMenu(itemName) {
    await this.adminMenu.click();
    await this.page.locator('.dropdown-menu.show').getByText(itemName, { exact: true }).click();
  }
}
