// Minimal HS256 JWT helpers (no extra dependency) used to create session-data
// variants for the session suite: expired tokens, tokens signed with the wrong
// secret, payloads modified without re-signing, and "alg: none" tokens.
import crypto from 'node:crypto';

const b64url = (input) =>
  Buffer.from(typeof input === 'string' ? input : JSON.stringify(input)).toString('base64url');

/** Signs a payload with HS256. */
export function signJwt(payload, secret) {
  const header = b64url({ alg: 'HS256', typ: 'JWT' });
  const body = b64url(payload);
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

/** Decodes a JWT payload without verifying it. */
export function decodeJwt(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
}

/** Replaces the payload but keeps the ORIGINAL signature (tampered token). */
export function tamperPayload(token, changes) {
  const [header, , sig] = token.split('.');
  const payload = { ...decodeJwt(token), ...changes };
  return `${header}.${b64url(payload)}.${sig}`;
}

/** Unsigned token with header alg "none". */
export function unsignedJwt(payload) {
  return `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url(payload)}.`;
}

/** Flips one character of the signature. */
export function corruptSignature(token) {
  const last = token.slice(-1);
  return token.slice(0, -1) + (last === 'A' ? 'B' : 'A');
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);
