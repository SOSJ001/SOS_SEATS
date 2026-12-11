/**
 * POST /api/telegram/webhook: Telegram bot updates for password reset.
 * Verified by the X-Telegram-Bot-Api-Secret-Token header. Always 200 once
 * verified so Telegram does not retry.
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { handleTelegramContact, handleTelegramStart } from "$lib/server/auth";
import { verifyTelegramWebhookSecret } from "$lib/server/telegram/bot";
import { hashKey, rateHit } from "$lib/server/security/rateLimit";

export const POST: RequestHandler = async ({ request }) => {
  if (!verifyTelegramWebhookSecret(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return json({ ok: false }, { status: 401 });
  }

  const update = await request.json().catch(() => null);
  const message = update?.message;
  const fromId = message?.from?.id;
  const chatId = message?.chat?.id;

  if (typeof fromId !== "number" || typeof chatId !== "number" || message?.chat?.type !== "private") {
    return json({ ok: true });
  }

  const isStart = typeof message.text === "string" && message.text.startsWith("/start");
  // Anything other than /start or a shared contact gets no reply, so the bot cannot be used to spam.
  if (!isStart && !message.contact) {
    return json({ ok: true });
  }

  try {
    if (!(await rateHit("telegram:user", hashKey(String(fromId)), 5, 10 * 60))) {
      return json({ ok: true });
    }
    if (message.contact) {
      await handleTelegramContact(fromId, chatId, message.contact);
    } else {
      const token = message.text.slice("/start".length).trim().slice(0, 64);
      await handleTelegramStart(fromId, chatId, token);
    }
  } catch (err) {
    console.error("telegram webhook failed:", err instanceof Error ? err.message : err);
  }

  return json({ ok: true });
};
