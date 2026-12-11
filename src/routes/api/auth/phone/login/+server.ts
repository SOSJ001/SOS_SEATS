/**
 * POST /api/auth/phone/login: username|phone + password session (roadmap 2.7).
 * Body: { identifier, password, turnstileToken? }
 * Rate limited per IP and per account; Turnstile after repeated failures.
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  loginWithPassword,
  setUserSessionCookie,
  AUTH_SERVICE_UNREACHABLE,
  resolvePhoneLoginEmail,
  ensureAuthUsernameProvisioned,
  withRegistryUserName,
} from "$lib/server/auth";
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

const INVALID_LOGIN = "Invalid username or phone or password";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  let body: {
    identifier?: string;
    password?: string;
    phone?: string;
    dial?: string;
    turnstileToken?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const identifierRaw =
    typeof body.identifier === "string"
      ? body.identifier.trim()
      : typeof body.phone === "string"
        ? body.phone.trim()
        : "";
  const password = typeof body.password === "string" ? body.password : "";
  const dial = typeof body.dial === "string" && body.dial.trim() ? body.dial.trim() : "+232";

  if (!identifierRaw || !password) {
    return json(
      { error: "Username or phone and password are required" },
      { status: 400 },
    );
  }
  if (identifierRaw.length > MAX_IDENTIFIER_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    return json({ error: INVALID_LOGIN }, { status: 401 });
  }

  const ip = clientIp(getClientAddress);

  return withMinDuration(AUTH_MIN_RESPONSE_MS, async () => {
    let resolved;
    try {
      const ipFail = await signInIpGate("login", ip);
      if (ipFail) return json(ipFail.body, { status: ipFail.status });
      resolved = await resolvePhoneLoginEmail(identifierRaw, dial);
      if (!resolved.ok && resolved.phone) {
        return json({ error: resolved.error }, { status: 400 });
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : AUTH_SERVICE_UNREACHABLE;
      return json({ error: message }, { status: 503 });
    }

    const accountKey = resolved.ok ? resolved.email : identifierRaw;
    const fail = async () => {
      let captchaRequired = false;
      try {
        captchaRequired = await recordSignInFailure({ scope: "login", accountKey, ip });
      } catch (err) {
        console.error("sign-in failure record failed:", err instanceof Error ? err.message : err);
      }
      return json({ error: INVALID_LOGIN, captchaRequired }, { status: 401 });
    };

    try {
      const gate = await signInGate({
        scope: "login",
        accountKey,
        ip,
        turnstileToken: body.turnstileToken,
      });
      if (gate) return json(gate.body, { status: gate.status });
    } catch (err) {
      console.error("sign-in gate failed:", err instanceof Error ? err.message : err);
      return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
    }

    if (!resolved.ok) {
      return fail();
    }

    const { data, error } = await loginWithPassword(resolved.email, password);

    if (error?.message === AUTH_SERVICE_UNREACHABLE) {
      return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
    }
    if (isSupabaseRateLimited(error)) {
      return json({ error: TOO_MANY_ATTEMPTS }, { status: 429 });
    }
    if (error || !data.session || !data.user) {
      return fail();
    }

    const meta = data.user.user_metadata || {};
    await ensureAuthUsernameProvisioned({
      authUserId: data.user.id,
      userName: meta.userName || null,
    });

    setUserSessionCookie(cookies, await withRegistryUserName(data.user));

    return json({ userId: data.user.id }, { status: 200 });
  });
};
