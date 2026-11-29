// E2E workflow: logged-in customer writes a product review (database update).
import { test, expect } from '../../common/fixtures.js';
import { PRODUCTS } from '../../common/test-data.js';
import { findProductByName } from '../../common/db.js';

test.describe('E2E-REVIEW: Product reviews', () => {
  test('E2E-REVIEW-01: user posts a review; it is shown and stored, and rating stats update', async ({ app, freshUser }) => {
    const comment = `Great sound quality - ${freshUser.email}`;
    const before = await findProductByName(PRODUCTS.airpods.name);

    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.airpods.name);
    await app.product.writeReview(4, comment);

    await app.expectToast('Review created successfully');
    await expect(app.product.reviewsSection.locator('p', { hasText: comment })).toBeVisible();

    // NOTE: the seed data stores fake counters (numReviews: 12 with an empty
    // reviews list), so we compare against the real reviews array instead.
    const after = await findProductByName(PRODUCTS.airpods.name);
    expect(after.reviews).toHaveLength(before.reviews.length + 1);
    expect(after.numReviews).toBe(after.reviews.length);
    const review = after.reviews.find((r) => r.comment === comment);
    expect(review).toMatchObject({ name: freshUser.name, rating: 4 });
    const avg = after.reviews.reduce((a, r) => a + r.rating, 0) / after.reviews.length;
    expect(after.rating).toBeCloseTo(avg, 5);
  });

  test('E2E-REVIEW-02: the same user cannot review the same product twice', async ({ app, freshUser }) => {
    await app.login.loginAs(freshUser);
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await app.product.writeReview(5, 'First review');
    await app.expectToast('Review created successfully');

    await app.product.writeReview(1, 'Second review');
    await app.expectToast('Product already reviewed');

    const product = await findProductByName(PRODUCTS.mouse.name);
    const mine = product.reviews.filter((r) => r.user.toString() === freshUser._id);
    expect(mine).toHaveLength(1);
  });

  test('E2E-REVIEW-03: guest sees a sign-in prompt instead of the review form', async ({ app, page }) => {
    await app.home.goto();
    await app.home.openProduct(PRODUCTS.mouse.name);
    await expect(page.getByText('to write a review')).toBeVisible();
    await expect(app.product.ratingSelect).toHaveCount(0);
  });
});
