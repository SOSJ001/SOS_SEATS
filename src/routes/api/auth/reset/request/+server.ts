/**
 * POST /api/auth/reset/request: start a password reset.
 * Body: { identifier, channel: "email" | "telegram" }
 * Same response whether or not an account matched, so it never reveals accounts.
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  AUTH_SERVICE_UNREACHABLE,
  createResetToken,
  isResetRateLimited,
  pruneResetTokens,
  resetIdentifierKey,
  resolveResetTarget,
  sha256,
} from "$lib/server/auth";
import { sendPasswordResetEmail } from "$lib/server/email/resend";
import { telegramConfigured, telegramDeepLink } from "$lib/server/telegram/bot";

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
  let body: { identifier?: string; channel?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const channel = body.channel === "telegram" ? "telegram" : body.channel === "email" ? "email" : null;

  if (!identifier) {
    return json({ error: "Enter your username, email or phone number" }, { status: 400 });
  }
  if (!channel) {
    return json({ error: "Choose how to receive your reset" }, { status: 400 });
  }
  if (channel === "telegram" && !telegramConfigured()) {
    return json(
      { error: "Telegram reset is not available right now. Please contact support." },
      { status: 503 },
    );
  }

  let ip = "unknown";
  try {
    ip = getClientAddress();
  } catch {
    /* adapter without client address */
  }

  const identifierHash = sha256(resetIdentifierKey(identifier));
  const ipHash = sha256(ip);

  try {
    await pruneResetTokens();

    if (await isResetRateLimited(identifierHash, ipHash)) {
      return json(
        { error: "Too many reset requests. Please wait a few minutes and try again." },
        { status: 429 },
      );
    }

    const target = await resolveResetTarget(identifier);
    const matched =
      !!target &&
      ((channel === "email" && target.kind === "email") ||
        (channel === "telegram" && target.kind === "phone"));

    const token = await createResetToken({
      authUserId: matched ? target!.authUserId : null,
      channel,
      identifierHash,
      ipHash,
    });

    if (channel === "email") {
      if (matched) {
        const link = `${url.origin}/sign-in/reset-password?token=${encodeURIComponent(token)}`;
        await sendPasswordResetEmail(target!.email, link);
      }
      return json({ ok: true });
    }

    return json({ ok: true, token, telegramUrl: telegramDeepLink(token) });
  } catch (err) {
    console.error("password reset request failed:", err instanceof Error ? err.message : err);
    return json({ error: AUTH_SERVICE_UNREACHABLE }, { status: 503 });
  }
};
