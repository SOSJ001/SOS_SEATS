/**
 * Shared auth rate limiting backed by auth_rate_events (see migration
 * 20261211120000_auth_rate_limits.sql). Keys are hashed before storage.
 */
import { createHash } from "crypto";
import { isIP } from "net";
import { getServerSupabase } from "$lib/server/db";

export const TOO_MANY_ATTEMPTS =
  "Too many attempts. Please wait a few minutes and try again.";

export function hashKey(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Client IP for limits; IPv6 is reduced to its /64 so one host cannot rotate addresses. */
export function clientIp(getClientAddress: () => string): string {
  let ip = "unknown";
  try {
    ip = getClientAddress();
  } catch {
    /* adapter without client address */
  }
  return ip;
}

export function ipKey(ip: string): string {
  if (isIP(ip) === 6 && !ip.startsWith("::ffff:")) {
    const groups = expandIpv6(ip);
    if (groups) return hashKey(`${groups.slice(0, 4).join(":")}::/64`);
  }
  return hashKey(ip.replace(/^::ffff:/, ""));
}

function expandIpv6(ip: string): string[] | null {
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail !== undefined && tail ? tail.split(":") : [];
  if (tail === undefined) return left.length === 8 ? left : null;
  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;
  return [...left, ...Array(missing).fill("0"), ...right];
}

/** Records a hit and returns true, or false when the key is over the limit. */
export async function rateHit(
  bucket: string,
  keyHash: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  maybePrune();
  const { data, error } = await getServerSupabase().rpc("auth_rate_hit", {
    p_bucket: bucket,
    p_key_hash: keyHash,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) throw new Error(error.message);
  return data === true;
}

/** Seconds until enough hits leave the window for this key to pass again. */
export async function rateRetryAfterSeconds(
  bucket: string,
  keyHash: string,
  limit: number,
  windowSeconds: number,
): Promise<number> {
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
  const { data, error } = await getServerSupabase()
    .from("auth_rate_events")
    .select("created_at")
    .eq("bucket", bucket)
    .eq("key_hash", keyHash)
    .gte("created_at", since)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);

  const hits = (data || [])
    .map((row) => new Date(row.created_at as string).getTime())
    .filter((time) => Number.isFinite(time));
  if (hits.length < limit) return 0;

  const unlockAt = hits[hits.length - limit] + windowSeconds * 1000;
  return Math.max(1, Math.ceil((unlockAt - Date.now()) / 1000));
}

export async function rateCount(
  bucket: string,
  keyHash: string,
  windowSeconds: number,
): Promise<number> {
  const { data, error } = await getServerSupabase().rpc("auth_rate_count", {
    p_bucket: bucket,
    p_key_hash: keyHash,
    p_window_seconds: windowSeconds,
  });
  if (error) throw new Error(error.message);
  return typeof data === "number" ? data : 0;
}

export async function rateRecord(bucket: string, keyHash: string): Promise<void> {
  const { error } = await getServerSupabase().rpc("auth_rate_record", {
    p_bucket: bucket,
    p_key_hash: keyHash,
  });
  if (error) throw new Error(error.message);
}

function maybePrune() {
  if (Math.random() >= 0.02) return;
  getServerSupabase()
    .rpc("auth_rate_prune")
    .then(({ error }) => {
      if (error) console.error("auth rate prune failed:", error.message);
    });
}

/** Runs fn and pads the response to at least ms, so timing does not reveal accounts. */
export async function withMinDuration<T>(ms: number, fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    return await fn();
  } finally {
    const left = ms - (Date.now() - started);
    if (left > 0) await new Promise((r) => setTimeout(r, left));
  }
}

/** Supabase Auth answered 429 (its own per-IP limit, shared by all our users). */
export function isSupabaseRateLimited(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { status?: number; code?: string };
  return e.status === 429 || e.code === "over_request_rate_limit";
}

export const AUTH_MIN_RESPONSE_MS = 600;
export const MAX_IDENTIFIER_LENGTH = 254;
export const MAX_PASSWORD_LENGTH = 72;
export const MIN_PASSWORD_LENGTH = 6;
