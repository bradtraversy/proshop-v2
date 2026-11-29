// Thin helpers that call the backend REST API directly.
// Used for fast test SETUP (e.g. creating a user) so that each test only
// exercises the UI for the behaviour it is actually testing.
import { request as playwrightRequest } from '@playwright/test';
import { API_URL } from './config.js';

/** Registers a user through POST /api/users and returns the created record. */
export async function registerUserViaApi(user) {
  const ctx = await playwrightRequest.newContext({ baseURL: API_URL });
  try {
    const res = await ctx.post('/api/users', { data: user });
    if (!res.ok()) {
      throw new Error(`Registration failed (${res.status()}): ${await res.text()}`);
    }
    return await res.json(); // { _id, name, email, isAdmin }
  } finally {
    await ctx.dispose();
  }
}
