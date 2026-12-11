/**
 * POST /api/auth/staff/login: door staff session (roadmap 7.3 / FR-43).
 * Body: { identifier, password, turnstileToken? }. Identifier is one email or phone value.
 * Rate limited per IP and per account; Turnstile after repeated failures.
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  loginWithPassword,
  setUserSessionCookie,
  AUTH_SERVICE_UNREACHABLE,
} from "$lib/server/auth";
import { findActiveStaffLogin } from "$lib/server/staff";
import {
  AUTH_MIN_RESPONSE_MS,
  MAX_IDENTIFIER_LENGTH,
  MAX_PASSWORD_LENGTH,
  TOO_MANY_ATTEMPTS,
  clientIp,
  isSupabaseRateLimited,
  withMinDuration,
} from "$lib/server/security/rateLimit";
import {
  recordSignInFailure,
  signInGate,
  signInIpGate,
} from "$lib/server/security/authGuard";

// Same message for unknown, revoked, banned and wrong password, so contacts can't be probed.
const INVALID_LOGIN = "Invalid email, phone or password.";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  let body: { identifier?: string; password?: string; turnstileToken?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const identifier =
    typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!identifier || !password) {
    return json(
      { error: "Email or phone and password are required" },
      { status: 400 },
    );
  }
  if (identifier.length > MAX_IDENTIFIER_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return json({ error: INVALID_LOGIN }, { status: 401 });
  }

  const ip = clientIp(getClientAddress);

  return withMinDuration(AUTH_MIN_RESPONSE_MS, async () => {
    let email: string | null;
    try {
      const ipFail = await signInIpGate("staff_login", ip);
      if (ipFail) return json(ipFail.body, { status: ipFail.status });
      email = await findActiveStaffLogin(identifier);
    } catch (err) {
      console.error(
        "staff login lookup failed:",
        err instanceof Error ? err.message : err,
      );
      return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
    }

    const accountKey = email || identifier;
    const fail = async () => {
      let captchaRequired = false;
      try {
        captchaRequired = await recordSignInFailure({ scope: "staff_login", accountKey, ip });
      } catch (err) {
        console.error("sign-in failure record failed:", err instanceof Error ? err.message : err);
      }
      return json({ error: INVALID_LOGIN, captchaRequired }, { status: 401 });
    };

    try {
      const gate = await signInGate({
        scope: "staff_login",
        accountKey,
        ip,
        turnstileToken: body.turnstileToken,
      });
      if (gate) return json(gate.body, { status: gate.status });
    } catch (err) {
      console.error("staff sign-in gate failed:", err instanceof Error ? err.message : err);
      return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
    }

    if (!email) {
      return fail();
    }

    const { data, error } = await loginWithPassword(email, password);

    if (error?.message === AUTH_SERVICE_UNREACHABLE) {
      return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
    }
    if (isSupabaseRateLimited(error)) {
      return json({ error: TOO_MANY_ATTEMPTS }, { status: 429 });
    }
    if (error || !data.session || !data.user) {
      return fail();
    }

    setUserSessionCookie(cookies, data.user);

    return json({ userId: data.user.id }, { status: 200 });
  });
};
