// E2E workflow: user edits their own profile (database update).
import { test, expect } from '../../common/fixtures.js';
import { findUserByEmail } from '../../common/db.js';

test.describe('E2E-PROFILE: Profile management', () => {
  test('E2E-PROFILE-01: user changes their name; header and DB are updated', async ({ app, freshUser }) => {
    const newName = `${freshUser.name} Renamed`;

    await app.login.loginAs(freshUser);
    await app.profile.goto();
    await expect(app.profile.email).toHaveValue(freshUser.email);
    await app.profile.update({ name: newName });

    await app.expectToast('Profile updated successfully');
    await app.header.expectLoggedInAs(newName);
    expect((await findUserByEmail(freshUser.email)).name).toBe(newName);
  });

  test('E2E-PROFILE-02: user changes their password and can log in with the new one only', async ({ app, page, freshUser }) => {
    const newPassword = 'N3wPassw0rd!';

    await app.login.loginAs(freshUser);
    await app.profile.goto();
    await app.profile.update({ password: newPassword });
    await app.expectToast('Profile updated successfully');
    await app.header.logout();

    // Old password no longer works
    await app.login.login(freshUser.email, freshUser.password);
    await app.expectToast('Invalid email or password');

    // New password works
    await page.reload();
    await app.login.login(freshUser.email, newPassword);
    await app.header.expectLoggedInAs(freshUser.name);
  });

  test('E2E-PROFILE-03: user can still log in after changing only their name', async ({ app, freshUser }) => {
    const newName = `${freshUser.name} Edited`;

    await app.login.loginAs(freshUser);
    await app.profile.goto();
    await app.profile.update({ name: newName }); // password left blank = unchanged
    await app.expectToast('Profile updated successfully');
    await app.header.logout();

    // The password was never changed, so the original one must still work.
    await app.login.login(freshUser.email, freshUser.password);
    await app.header.expectLoggedInAs(newName);
  });

  test('E2E-PROFILE-04: mismatched new passwords are rejected and nothing is saved', async ({ app, freshUser }) => {
    const before = await findUserByEmail(freshUser.email);

    await app.login.loginAs(freshUser);
    await app.profile.goto();
    await app.profile.update({ password: 'abcdef1!', confirmPassword: 'different1!' });

    await app.expectToast('Passwords do not match');
    const after = await findUserByEmail(freshUser.email);
    expect(after.password).toBe(before.password);
  });
});
