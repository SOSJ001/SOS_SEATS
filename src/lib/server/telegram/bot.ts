/**
 * Minimal Telegram Bot API client (server only).
 * Env: TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_WEBHOOK_SECRET.
 */
import { timingSafeEqual } from "crypto";
import { env } from "$env/dynamic/private";

export const contactKeyboard = {
  keyboard: [[{ text: "Share my phone number", request_contact: true }]],
  one_time_keyboard: true,
  resize_keyboard: true,
};

export const removeKeyboard = { remove_keyboard: true };

export function telegramBotUsername(): string | null {
  const name = env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  return name || null;
}

export function telegramConfigured(): boolean {
  return !!env.TELEGRAM_BOT_TOKEN && !!telegramBotUsername();
}

export function telegramDeepLink(startParam: string): string | null {
  const name = telegramBotUsername();
  return name ? `https://t.me/${name}?start=${startParam}` : null;
}

/** Checks the X-Telegram-Bot-Api-Secret-Token header set via setWebhook. */
export function verifyTelegramWebhookSecret(header: string | null): boolean {
  const secret = env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function sendTelegramMessage(
  chatId: number,
  text: string,
  replyMarkup?: object,
): Promise<void> {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("Telegram is not configured (TELEGRAM_BOT_TOKEN)");
    return;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
    });
    if (!res.ok) {
      console.error("Telegram sendMessage failed:", res.status, await res.text().catch(() => ""));
    }
  } catch (err) {
    console.error("Telegram sendMessage failed:", err instanceof Error ? err.message : err);
  }
}
