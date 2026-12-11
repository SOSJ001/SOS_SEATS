/**
 * POST /api/auth/reset/confirm: set a new password and sign in.
 * Body: { token, code?, password } (code required for Telegram resets).
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  AUTH_SERVICE_UNREACHABLE,
  RESET_MIN_PASSWORD,
  confirmPasswordReset,
  ensureAuthUsernameProvisioned,
  setUserSessionCookie,
  withRegistryUserName,
} from "$lib/server/auth";
import { MAX_PASSWORD_LENGTH, clientIp } from "$lib/server/security/rateLimit";
import { ipGate } from "$lib/server/security/authGuard";

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
  let body: { token?: string; code?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const token = typeof body.token === "string" ? body.token.trim() : "";
  const code = typeof body.code === "string" ? body.code : undefined;
  const password = typeof body.password === "string" ? body.password : "";

  if (!token) {
    return json({ error: "This reset link is invalid or has expired." }, { status: 400 });
  }
  if (password.length < RESET_MIN_PASSWORD) {
    return json(
      { error: `Password should be at least ${RESET_MIN_PASSWORD} characters` },
      { status: 400 },
    );
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return json(
      { error: `Password should be at most ${MAX_PASSWORD_LENGTH} characters` },
      { status: 400 },
    );
  }
  if (token.length > 128) {
    return json({ error: "This reset link is invalid or has expired." }, { status: 400 });
  }

  try {
    const ipFail = await ipGate("reset_confirm:ip", clientIp(getClientAddress), 60, 10 * 60);
    if (ipFail) return json(ipFail.body, { status: ipFail.status });

    const result = await confirmPasswordReset({ token, code, password });
    if (!result.ok) {
      return json({ error: result.error }, { status: result.status });
    }

    const { user } = result;
    const meta = (user.user_metadata || {}) as { userName?: string | null };
    await ensureAuthUsernameProvisioned({
      authUserId: user.id,
      userName: meta.userName || null,
    });
    setUserSessionCookie(cookies, await withRegistryUserName(user));

    return json({ ok: true });
  } catch (err) {
    console.error("password reset confirm failed:", err instanceof Error ? err.message : err);
    return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
  }
};
