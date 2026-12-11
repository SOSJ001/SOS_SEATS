/**
 * POST /api/auth/phone/signup: phone+password create account (roadmap 2.7).
 * Body: { phone, password, userName }
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  normalizeAuthPhone,
  signUpWithPhone,
  setUserSessionCookie,
  AUTH_SERVICE_UNREACHABLE,
  normalizeUsername,
  isUsernameTaken,
  provisionAuthUsername,
} from "$lib/server/auth";
import {
  MAX_PASSWORD_LENGTH,
  TOO_MANY_ATTEMPTS,
  clientIp,
  isSupabaseRateLimited,
} from "$lib/server/security/rateLimit";
import { signUpGate } from "$lib/server/security/authGuard";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  let body: {
    phone?: string;
    password?: string;
    userName?: string;
    dial?: string;
    turnstileToken?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const phoneRaw = typeof body.phone === "string" ? body.phone : "";
  const password = typeof body.password === "string" ? body.password : "";
  const userNameRaw =
    typeof body.userName === "string" ? body.userName.trim() : "";

  if (!phoneRaw || !password || !userNameRaw) {
    return json(
      { error: "Username, phone number, and password are required" },
      { status: 400 },
    );
  }

  if (password.length < 6) {
    return json(
      { error: "Password should be at least 6 characters" },
      { status: 400 },
    );
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return json(
      { error: `Password should be at most ${MAX_PASSWORD_LENGTH} characters` },
      { status: 400 },
    );
  }

  const usernameNorm = normalizeUsername(userNameRaw);
  if (!usernameNorm.ok) {
    return json({ error: usernameNorm.error }, { status: 400 });
  }

  const dial = typeof body.dial === "string" && body.dial.trim() ? body.dial.trim() : "+232";
  const normalized = normalizeAuthPhone(phoneRaw, dial);
  if (!normalized.ok) {
    return json(
      { error: normalized.phone ? normalized.error : "Enter a valid phone number." },
      { status: 400 },
    );
  }

  const ip = clientIp(getClientAddress);
  try {
    const gate = await signUpGate(ip, body.turnstileToken);
    if (gate) return json(gate.body, { status: gate.status });
    if (await isUsernameTaken(usernameNorm.username)) {
      return json({ error: "Username already taken" }, { status: 400 });
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : AUTH_SERVICE_UNREACHABLE;
    return json({ error: message }, { status: 503 });
  }

  const { data, error } = await signUpWithPhone(
    normalized.e164,
    password,
    usernameNorm.username,
  );

  if (error?.message === AUTH_SERVICE_UNREACHABLE) {
    return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
  }

  if (isSupabaseRateLimited(error)) {
    return json({ error: TOO_MANY_ATTEMPTS }, { status: 429 });
  }

  if (error) {
    return json({ error: error.message }, { status: 400 });
  }

  if (!data.session || !data.user) {
    return json(
      {
        error:
          "Account created but email confirmation is required before you can sign in.",
      },
      { status: 400 },
    );
  }

  const provisioned = await provisionAuthUsername({
    authUserId: data.user.id,
    username: usernameNorm.username,
  });
  if (!provisioned.ok) {
    return json(
      { error: provisioned.error },
      { status: provisioned.conflict ? 400 : 500 },
    );
  }

  setUserSessionCookie(cookies, data.user);

  return json({ userId: data.user.id }, { status: 201 });
};
