import { expect } from '@playwright/test';

/** /login */
export class LoginPage {
  constructor(page) {
    this.page = page;
    this.email = page.getByLabel('Email Address');
    this.password = page.getByLabel('Password');
    this.submit = page.getByRole('button', { name: 'Sign In' });
    this.registerLink = page.getByRole('link', { name: 'Register' });
  }

  async goto(redirect) {
    await this.page.goto(redirect ? `/login?redirect=${redirect}` : '/login');
  }

  async login(email, password) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }

  /** Full login from scratch, waiting until the header shows the user. */
  async loginAs(user) {
    await this.goto();
    await this.login(user.email, user.password);
    await expect(this.page.locator('#username')).toHaveText(user.name);
  }
}

/** /register */
export class RegisterPage {
  constructor(page) {
    this.page = page;
    this.name = page.getByLabel('Name');
    this.email = page.getByLabel('Email Address');
    this.password = page.getByLabel('Password', { exact: true });
    this.confirmPassword = page.getByLabel('Confirm Password');
    this.submit = page.getByRole('button', { name: 'Register' });
  }

  async goto() {
    await this.page.goto('/register');
  }

  async register({ name, email, password, confirmPassword = password }) {
    await this.name.fill(name);
    await this.email.fill(email);
    await this.password.fill(password);
    await this.confirmPassword.fill(confirmPassword);
    await this.submit.click();
  }
}
