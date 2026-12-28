/**
 * Guest marketplace checkout identity.
 * Signed-out buyers get a random uuid in an httpOnly cookie. Holds, payment
 * codes, and orders use that uuid as buyer_id. The cookie is HMAC-signed so a
 * forged id cannot poll or open someone else's payment.
 * Do not import from client components.
 */
import type { Cookies } from "@sveltejs/kit";
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "crypto";
import { dev } from "$app/environment";
import { env } from "$env/dynamic/private";
import { cookieOptions } from "./cookies";

const COOKIE_NAME = "sos_guest_checkout";
const MAX_AGE = 60 * 60 * 24 * 7;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let devSecret: string | null = null;

function guestSecret(): string {
  const secret = env.SESSION_SECRET;
  if (typeof secret === "string" && secret.length >= 32) return secret;
  if (dev) {
    devSecret ??= randomBytes(32).toString("hex");
    return devSecret;
  }
  throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
}

function sign(id: string): string {
  return createHmac("sha256", guestSecret()).update(id).digest("base64url");
}

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/** Verified guest checkout id, or null if the cookie is missing or tampered. */
export function readGuestCheckoutId(cookies: Cookies): string | null {
  const raw = cookies.get(COOKIE_NAME);
  if (!raw) return null;

  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const id = raw.slice(0, dot);
  if (!isUuid(id)) return null;

  const given = Buffer.from(raw.slice(dot + 1), "base64url");
  let expected: Buffer;
  try {
    expected = Buffer.from(sign(id), "base64url");
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  return id;
}

/** Return the existing guest id, or mint one and set the signed cookie. */
export function ensureGuestCheckoutId(cookies: Cookies): string {
  const existing = readGuestCheckoutId(cookies);
  if (existing) return existing;
  const id = randomUUID();
  cookies.set(COOKIE_NAME, `${id}.${sign(id)}`, cookieOptions(MAX_AGE));
  return id;
}

/**
 * Buyer id for marketplace checkout APIs.
 * A signed-in session always wins over a leftover guest cookie.
 */
export function checkoutBuyerId(
  userId: string | null | undefined,
  cookies: Cookies
): string | null {
  if (userId) return userId;
  return readGuestCheckoutId(cookies);
}
