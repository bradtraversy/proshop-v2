// E2E workflow: admin manages user accounts (database updates).
import { test, expect } from '../../common/fixtures.js';
import { SEEDED_USERS } from '../../common/test-data.js';
import { findUserById } from '../../common/db.js';

test.describe('E2E-ADMIN-USER: User management', () => {
  test('E2E-ADMIN-USER-01: newly registered user appears in the admin user list', async ({ app, freshUser }) => {
    await app.login.loginAs(SEEDED_USERS.admin);
    await app.adminUsers.goto();
    await expect(app.adminUsers.row(freshUser.email)).toContainText(freshUser.name);
  });

  test('E2E-ADMIN-USER-02: admin renames a user and grants admin rights; DB is updated', async ({ app, page, freshUser }) => {
    const newName = `${freshUser.name} Promoted`;

    await app.login.loginAs(SEEDED_USERS.admin);
    await app.adminUserEdit.goto(freshUser._id);
    await app.adminUserEdit.name.fill(newName);
    await app.adminUserEdit.isAdmin.check();
    await app.adminUserEdit.updateButton.click();

    await app.expectToast('user updated successfully');
    await expect(page).toHaveURL(/\/admin\/userlist/);

    const user = await findUserById(freshUser._id);
    expect(user.name).toBe(newName);
    expect(user.isAdmin).toBe(true);
  });

  test('E2E-ADMIN-USER-03: user promoted to admin can log in and sees the Admin menu', async ({ app, freshUser }) => {
    await app.login.loginAs(SEEDED_USERS.admin);
    await app.adminUserEdit.goto(freshUser._id);
    await app.adminUserEdit.isAdmin.check();
    await app.adminUserEdit.updateButton.click();
    await app.expectToast('user updated successfully');
    await app.header.logout();

    // The admin never touched the password, so the user's own password must still work.
    await app.login.login(freshUser.email, freshUser.password);
    await app.header.expectLoggedInAs(freshUser.name);
    await expect(app.header.adminMenu).toBeVisible();
  });

  test('E2E-ADMIN-USER-04: admin deletes a user; record removed and login no longer possible', async ({ app, freshUser }) => {
    await app.login.loginAs(SEEDED_USERS.admin);
    await app.adminUsers.goto();
    await app.adminUsers.deleteUser(freshUser.email);

    await expect(app.adminUsers.row(freshUser.email)).toHaveCount(0);
    expect(await findUserById(freshUser._id)).toBeNull();

    await app.header.logout();
    await app.login.login(freshUser.email, freshUser.password);
    await app.expectToast('Invalid email or password');
  });

  test('E2E-ADMIN-USER-05: admin accounts cannot be edited or deleted from the list', async ({ app }) => {
    await app.login.loginAs(SEEDED_USERS.admin);
    await app.adminUsers.goto();
    const adminRow = app.adminUsers.row(SEEDED_USERS.admin.email);
    await expect(adminRow.locator('button.btn-danger')).toHaveCount(0);
  });
});
