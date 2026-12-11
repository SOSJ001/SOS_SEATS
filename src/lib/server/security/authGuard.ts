/**
 * Rate-limit and Turnstile gates shared by the sign-in, sign-up and reset routes.
 * Per-account failures ask for Turnstile instead of locking, so nobody can lock
 * a user out by guessing their password; hard locks apply per account + IP.
 */
import {
  TOO_MANY_ATTEMPTS,
  hashKey,
  ipKey,
  rateCount,
  rateHit,
  rateRecord,
} from "./rateLimit";
import {
  TURNSTILE_FAILED,
  turnstileEnabled,
  verifyTurnstile,
  type TurnstileAction,
} from "./turnstile";

export type GateFailure = {
  status: number;
  body: { error: string; captchaRequired?: boolean };
};

const FIFTEEN_MIN = 15 * 60;
const HOUR = 60 * 60;

const SIGN_IN_IP_LIMIT = 100;
const PAIR_FAIL_LIMIT = 10;
const ACCOUNT_CAPTCHA_AFTER = 3;
const ACCOUNT_BACKSTOP_LIMIT = 50;
const ACCOUNT_LOCK_WITHOUT_TURNSTILE = 5;

const tooMany = (): GateFailure => ({ status: 429, body: { error: TOO_MANY_ATTEMPTS } });

/** Counts one request against an IP limit; returns a 429 failure when over it. */
export async function ipGate(
  bucket: string,
  ip: string,
  limit: number,
  windowSeconds: number,
): Promise<GateFailure | null> {
  return (await rateHit(bucket, ipKey(ip), limit, windowSeconds)) ? null : tooMany();
}

/** Requires a valid Turnstile token (no-op when Turnstile is not configured). */
export async function turnstileGate(
  token: unknown,
  action: TurnstileAction,
  ip: string,
): Promise<GateFailure | null> {
  if (await verifyTurnstile(token, action, ip)) return null;
  return { status: 403, body: { error: TURNSTILE_FAILED, captchaRequired: true } };
}

function accountHash(accountKey: string): string {
  return hashKey(accountKey.trim().toLowerCase());
}

function pairHash(accountKey: string, ip: string): string {
  return hashKey(`${accountHash(accountKey)}:${ipKey(ip)}`);
}

/** Sign-up: IP flood guard plus Turnstile, run before any username/email lookup. */
export async function signUpGate(ip: string, turnstileToken: unknown): Promise<GateFailure | null> {
  const ipFail = await ipGate("signup:ip", ip, 30, HOUR);
  if (ipFail) return ipFail;
  return turnstileGate(turnstileToken, "signup", ip);
}

/** Flood guard per IP, run before any account lookup. */
export function signInIpGate(scope: "login" | "staff_login", ip: string) {
  return ipGate(`${scope}:ip`, ip, SIGN_IN_IP_LIMIT, FIFTEEN_MIN);
}

/**
 * Per-account sign-in gate, run before the password check. `scope` separates
 * attendee and staff sign-in; `accountKey` is the resolved login email or the
 * typed identifier when no account matched.
 */
export async function signInGate(input: {
  scope: "login" | "staff_login";
  accountKey: string;
  ip: string;
  turnstileToken: unknown;
}): Promise<GateFailure | null> {
  const { scope, accountKey, ip } = input;

  const acct = accountHash(accountKey);
  const [pairFails, recentFails, hourFails] = await Promise.all([
    rateCount(`${scope}:fail_pair`, pairHash(accountKey, ip), FIFTEEN_MIN),
    rateCount(`${scope}:fail_acct`, acct, FIFTEEN_MIN),
    rateCount(`${scope}:fail_acct`, acct, HOUR),
  ]);

  if (pairFails >= PAIR_FAIL_LIMIT) return tooMany();

  if (!turnstileEnabled()) {
    return recentFails >= ACCOUNT_LOCK_WITHOUT_TURNSTILE ? tooMany() : null;
  }

  if (hourFails >= ACCOUNT_BACKSTOP_LIMIT) return tooMany();
  if (recentFails >= ACCOUNT_CAPTCHA_AFTER) {
    return turnstileGate(input.turnstileToken, scope, ip);
  }
  return null;
}

/** Records a failed sign-in; returns whether the next attempt needs Turnstile. */
export async function recordSignInFailure(input: {
  scope: "login" | "staff_login";
  accountKey: string;
  ip: string;
}): Promise<boolean> {
  const { scope, accountKey, ip } = input;
  const acct = accountHash(accountKey);
  await Promise.all([
    rateRecord(`${scope}:fail_acct`, acct),
    rateRecord(`${scope}:fail_pair`, pairHash(accountKey, ip)),
  ]);
  if (!turnstileEnabled()) return false;
  const recent = await rateCount(`${scope}:fail_acct`, acct, FIFTEEN_MIN);
  return recent >= ACCOUNT_CAPTCHA_AFTER;
}
