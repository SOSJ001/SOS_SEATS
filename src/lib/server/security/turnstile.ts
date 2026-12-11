/**
 * Cloudflare Turnstile server-side check (canonical siteverify).
 * Env: TURNSTILE_SECRET (server only), TURNSTILE_HOSTNAMES (comma separated
 * frontend hostnames for this deployment). Without TURNSTILE_SECRET the check is
 * skipped and the rate limits are the only guard.
 */
import { env } from "$env/dynamic/private";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type TurnstileAction = "signup" | "login" | "staff_login" | "password_reset";

export const TURNSTILE_FAILED = "Please complete the security check and try again.";

export function turnstileEnabled(): boolean {
  return !!env.TURNSTILE_SECRET;
}

function expectedHostnames(): Set<string> {
  return new Set(
    (env.TURNSTILE_HOSTNAMES ?? "")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean),
  );
}

/** True when the token is valid for this action and hostname. Fails closed. */
export async function verifyTurnstile(
  token: unknown,
  expectedAction: TurnstileAction,
  remoteIp: string,
): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET;
  if (!secret) return true;

  const hostnames = expectedHostnames();
  if (typeof token !== "string" || token.length === 0 || token.length > 2048 || hostnames.size === 0) {
    return false;
  }

  let result: { success?: boolean; action?: string; hostname?: string; "error-codes"?: string[] };
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp && remoteIp !== "unknown") body.set("remoteip", remoteIp);
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body,
    });
    if (!res.ok) throw new Error(`siteverify ${res.status}`);
    result = await res.json();
  } catch (err) {
    console.error("Turnstile siteverify failed:", err instanceof Error ? err.message : err);
    return false;
  }

  return (
    result.success === true &&
    result.action === expectedAction &&
    typeof result.hostname === "string" &&
    hostnames.has(result.hostname)
  );
}
