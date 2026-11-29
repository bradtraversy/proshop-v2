// Helpers for SESSION-DATA based testing.
//
// ProShop keeps session state in two places:
//   1. Server session  -> `jwt` cookie (HTTP-only, JWT { userId }, 30 days)
//   2. Client session  -> localStorage: `userInfo` (name, email, isAdmin),
//                         `cart` (items, shippingAddress, paymentMethod)
// These helpers capture, replay and mutate that data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { request as playwrightRequest } from '@playwright/test';
import { API_URL } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SESSION_LOG_DIR = path.resolve(__dirname, '../reports/sessions');

/* ----------------------------- server session ---------------------------- */

/** Logs in through the API and returns the raw JWT from the Set-Cookie header. */
export async function loginForToken({ email, password }) {
  const ctx = await playwrightRequest.newContext({ baseURL: API_URL });
  try {
    const res = await ctx.post('/api/users/auth', { data: { email, password } });
    if (!res.ok()) throw new Error(`Login failed (${res.status()})`);
    const cookie = res.headersArray().find(
      (h) => h.name.toLowerCase() === 'set-cookie' && h.value.startsWith('jwt=')
    );
    return { token: cookie.value.split(';')[0].slice('jwt='.length), user: await res.json() };
  } finally {
    await ctx.dispose();
  }
}

/**
 * Sends one API request carrying the given JWT (or none) — i.e. replays a
 * request with a chosen session. Returns { status, body }.
 */
export async function apiRequest(method, url, { token, data } = {}) {
  const ctx = await playwrightRequest.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: token ? { Cookie: `jwt=${token}` } : {},
  });
  try {
    // Only send a body when there is one: a literal `null` JSON body is rejected
    // by express.json() before authentication runs (would show up as a 500).
    const res = await ctx.fetch(url, data == null ? { method } : { method, data });
    let body;
    try { body = await res.json(); } catch { body = await res.text(); }
    return { status: res.status(), body };
  } finally {
    await ctx.dispose();
  }
}

/** Reads the jwt cookie of a browser context. */
export async function getJwtCookie(context) {
  return (await context.cookies()).find((c) => c.name === 'jwt');
}

/** Puts a (possibly forged) JWT into the browser as the session cookie. */
export async function setJwtCookie(context, token) {
  await context.addCookies([{ name: 'jwt', value: token, domain: 'localhost', path: '/' }]);
}

/* ----------------------------- client session ---------------------------- */

export const readLocalStorage = (page, key) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key);

export const writeLocalStorage = (page, key, value) =>
  page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, value]);

/* ---------------------------- session recording -------------------------- */

/**
 * Starts recording every /api request the page makes (a "user session log").
 * Call stop() to get the list of { method, url, body, status }.
 */
export function recordSession(page) {
  const entries = [];
  const onResponse = async (res) => {
    const req = res.request();
    const url = new URL(req.url());
    if (!url.pathname.startsWith('/api/')) return;
    let body = null;
    try { body = req.postDataJSON(); } catch { body = req.postData(); }
    entries.push({ method: req.method(), url: url.pathname + url.search, body, status: res.status() });
  };
  page.on('response', onResponse);
  return {
    stop() {
      page.off('response', onResponse);
      return entries;
    },
  };
}

/** Saves a recorded session to reports/sessions/<name>.json (test evidence + replay input). */
export function saveSessionLog(name, data) {
  fs.mkdirSync(SESSION_LOG_DIR, { recursive: true });
  const file = path.join(SESSION_LOG_DIR, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

/** Loads a session saved by saveSessionLog, or null if it does not exist. */
export function loadSessionLog(name) {
  const file = path.join(SESSION_LOG_DIR, `${name}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}
