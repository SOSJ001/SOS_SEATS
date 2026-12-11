/**
 * Self-service password reset: email link (Resend) for email accounts,
 * Telegram contact check + code for phone accounts. Staff are excluded.
 * Rows in password_reset_tokens hold hashed tokens/codes and drive rate limits.
 */
import type { User } from "@supabase/supabase-js";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { getServerSupabase } from "$lib/server/db";
import { isPhoneSyntheticEmail, normalizeSlPhone, toSyntheticEmail } from "./phone";
import { isStaffSyntheticEmail } from "./staff";
import { normalizeUsername } from "./username";
import {
  contactKeyboard,
  removeKeyboard,
  sendTelegramMessage,
} from "$lib/server/telegram/bot";

export type ResetChannel = "email" | "telegram";

export const RESET_MIN_PASSWORD = 6;

const EMAIL_TTL_MS = 30 * 60 * 1000;
const TELEGRAM_TTL_MS = 10 * 60 * 1000;
const IDENTIFIER_LIMIT = 3;
const IDENTIFIER_WINDOW_MS = 15 * 60 * 1000;
const IP_LIMIT = 10;
const IP_WINDOW_MS = 60 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;
const RETENTION_MS = 24 * 60 * 60 * 1000;

const TABLE = "password_reset_tokens";

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function hashesEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Stable key for rate limiting: lowercased email/username or E.164 phone. */
export function resetIdentifierKey(identifier: string): string {
  const raw = identifier.trim();
  if (!raw.includes("@")) {
    const phone = normalizeSlPhone(raw);
    if (phone.ok) return phone.e164;
  }
  return raw.toLowerCase();
}

type ResetTarget = { authUserId: string; email: string; kind: "email" | "phone" };

async function authUserIdByEmail(email: string): Promise<string | null> {
  const db = getServerSupabase();
  const { data, error } = await db.rpc("find_auth_user_id_by_email", {
    p_email: email,
  });
  if (error) throw new Error(error.message);
  return (data as string | null) || null;
}

/** Account behind a username, email or SL phone, or null (staff count as none). */
export async function resolveResetTarget(identifier: string): Promise<ResetTarget | null> {
  const raw = identifier.trim();
  if (!raw) return null;

  const db = getServerSupabase();
  let authUserId: string | null = null;

  if (raw.includes("@")) {
    authUserId = await authUserIdByEmail(raw.toLowerCase());
  } else {
    const phone = normalizeSlPhone(raw);
    if (phone.ok) {
      authUserId = await authUserIdByEmail(toSyntheticEmail(phone.e164));
    } else {
      const norm = normalizeUsername(raw);
      if (!norm.ok) return null;
      const { data: row, error } = await db
        .from("web3_users")
        .select("linked_auth_user_id")
        .eq("username", norm.username)
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      authUserId = (row?.linked_auth_user_id as string | null) || null;
    }
  }

  if (!authUserId) return null;

  const { data, error } = await db.auth.admin.getUserById(authUserId);
  const email = data?.user?.email;
  if (error || !email || isStaffSyntheticEmail(email)) return null;

  return {
    authUserId,
    email,
    kind: isPhoneSyntheticEmail(email) ? "phone" : "email",
  };
}

/** Drops rows older than a day so the table stays small. */
export async function pruneResetTokens(): Promise<void> {
  const db = getServerSupabase();
  const cutoff = new Date(Date.now() - RETENTION_MS).toISOString();
  const { error } = await db.from(TABLE).delete().lt("created_at", cutoff);
  if (error) console.error("password reset prune failed:", error.message);
}

async function countSince(column: string, value: string, windowMs: number): Promise<number> {
  const db = getServerSupabase();
  const since = new Date(Date.now() - windowMs).toISOString();
  const { count, error } = await db
    .from(TABLE)
    .select("id", { count: "exact", head: true })
    .eq(column, value)
    .gte("created_at", since);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function isResetRateLimited(identifierHash: string, ipHash: string): Promise<boolean> {
  const [byIdentifier, byIp] = await Promise.all([
    countSince("identifier_hash", identifierHash, IDENTIFIER_WINDOW_MS),
    countSince("ip_hash", ipHash, IP_WINDOW_MS),
  ]);
  return byIdentifier >= IDENTIFIER_LIMIT || byIp >= IP_LIMIT;
}

/** Inserts a reset row and returns the raw token (only its hash is stored). */
export async function createResetToken(input: {
  authUserId: string | null;
  channel: ResetChannel;
  identifierHash: string;
  ipHash: string;
}): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const ttl = input.channel === "email" ? EMAIL_TTL_MS : TELEGRAM_TTL_MS;
  const db = getServerSupabase();
  const { error } = await db.from(TABLE).insert({
    auth_user_id: input.authUserId,
    channel: input.channel,
    token_hash: sha256(token),
    identifier_hash: input.identifierHash,
    ip_hash: input.ipHash,
    expires_at: new Date(Date.now() + ttl).toISOString(),
  });
  if (error) throw new Error(error.message);
  return token;
}

type ResetRow = {
  id: string;
  auth_user_id: string | null;
  channel: ResetChannel;
  code_hash: string | null;
  telegram_user_id: number | null;
  attempts: number;
};

const ROW_COLUMNS = "id, auth_user_id, channel, code_hash, telegram_user_id, attempts";

async function findActiveRowByToken(token: string): Promise<ResetRow | null> {
  if (!token) return null;
  const db = getServerSupabase();
  const { data, error } = await db
    .from(TABLE)
    .select(ROW_COLUMNS)
    .eq("token_hash", sha256(token))
    .is("consumed_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ResetRow | null) || null;
}

function isBanned(user: User): boolean {
  const until = (user as unknown as { banned_until?: string | null }).banned_until;
  if (!until) return false;
  const ts = new Date(until).getTime();
  return Number.isFinite(ts) && ts > Date.now();
}

const INVALID_LINK = "This reset link is invalid or has expired. Please start again.";

export type ConfirmResult =
  | { ok: true; user: User }
  | { ok: false; error: string; status: number };

/** Checks the token (and Telegram code), sets the new password, consumes the token. */
export async function confirmPasswordReset(input: {
  token: string;
  code?: string;
  password: string;
}): Promise<ConfirmResult> {
  const row = await findActiveRowByToken(input.token);
  if (!row || !row.auth_user_id) {
    return { ok: false, error: INVALID_LINK, status: 400 };
  }

  const db = getServerSupabase();

  if (row.channel === "telegram") {
    if (!row.code_hash) {
      return {
        ok: false,
        error: "Verify your phone number in Telegram first, then enter the code.",
        status: 400,
      };
    }
    if (row.attempts >= MAX_CODE_ATTEMPTS) {
      return { ok: false, error: "Too many wrong codes. Please start again.", status: 429 };
    }
    const code = (input.code || "").replace(/\s/g, "");
    if (!/^\d{6}$/.test(code) || !hashesEqual(sha256(code), row.code_hash)) {
      await db.from(TABLE).update({ attempts: row.attempts + 1 }).eq("id", row.id);
      return { ok: false, error: "That code is not correct.", status: 400 };
    }
  }

  const { data: userData, error: userErr } = await db.auth.admin.getUserById(row.auth_user_id);
  const user = userData?.user;
  if (userErr || !user || isStaffSyntheticEmail(user.email) || isBanned(user)) {
    return { ok: false, error: INVALID_LINK, status: 400 };
  }

  const { data: consumed, error: consumeErr } = await db
    .from(TABLE)
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("consumed_at", null)
    .select("id");
  if (consumeErr) throw new Error(consumeErr.message);
  if (!consumed?.length) {
    return { ok: false, error: INVALID_LINK, status: 400 };
  }

  const { error: updateErr } = await db.auth.admin.updateUserById(user.id, {
    password: input.password,
  });
  if (updateErr) {
    return { ok: false, error: updateErr.message || "Could not update password", status: 400 };
  }

  await db
    .from(TABLE)
    .update({ consumed_at: new Date().toISOString() })
    .eq("auth_user_id", user.id)
    .is("consumed_at", null);

  return { ok: true, user };
}

// ---------------------------------------------------------------------------
// Telegram bot side
// ---------------------------------------------------------------------------

const BOT_START_HINT =
  "To reset your SOS SEATS password, start from the sign-in page and choose \"Verify with Telegram\".";
const BOT_EXPIRED = "This reset request has expired. Please start again from the SOS SEATS sign-in page.";
const BOT_NO_MATCH =
  "We could not verify this number for a SOS SEATS account. Make sure your Telegram uses the same phone number as your account, or contact support.";

/** `/start <token>`: link this Telegram user to the reset row and ask for their contact. */
export async function handleTelegramStart(fromId: number, chatId: number, token: string) {
  const row = token ? await findActiveRowByToken(token) : null;
  if (!row || row.channel !== "telegram") {
    await sendTelegramMessage(chatId, token ? BOT_EXPIRED : BOT_START_HINT);
    return;
  }
  if (row.telegram_user_id && row.telegram_user_id !== fromId) {
    await sendTelegramMessage(chatId, BOT_EXPIRED);
    return;
  }

  const db = getServerSupabase();
  const { error } = await db
    .from(TABLE)
    .update({ telegram_user_id: fromId })
    .eq("id", row.id);
  if (error) throw new Error(error.message);

  await sendTelegramMessage(
    chatId,
    "To confirm it is you, tap the button below to share the phone number on this Telegram account.",
    contactKeyboard,
  );
}

/** Shared contact: must be the sender's own number and match the account's phone. */
export async function handleTelegramContact(
  fromId: number,
  chatId: number,
  contact: { user_id?: number; phone_number?: string },
) {
  if (contact.user_id !== fromId) {
    await sendTelegramMessage(chatId, "Please share your own number using the button.", contactKeyboard);
    return;
  }

  const db = getServerSupabase();
  const { data, error } = await db
    .from(TABLE)
    .select(ROW_COLUMNS)
    .eq("telegram_user_id", fromId)
    .eq("channel", "telegram")
    .is("consumed_at", null)
    .is("code_hash", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);

  const row = data as ResetRow | null;
  if (!row) {
    await sendTelegramMessage(chatId, BOT_EXPIRED, removeKeyboard);
    return;
  }

  const phone = normalizeSlPhone(contact.phone_number || "");
  let matches = false;
  if (phone.ok && row.auth_user_id) {
    const { data: userData } = await db.auth.admin.getUserById(row.auth_user_id);
    const email = userData?.user?.email || "";
    matches = email.toLowerCase() === toSyntheticEmail(phone.e164).toLowerCase();
  }

  if (!matches) {
    await sendTelegramMessage(chatId, BOT_NO_MATCH, removeKeyboard);
    return;
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const { error: updateErr } = await db
    .from(TABLE)
    .update({ code_hash: sha256(code) })
    .eq("id", row.id);
  if (updateErr) throw new Error(updateErr.message);

  await sendTelegramMessage(
    chatId,
    `Your SOS SEATS reset code is ${code}\n\nEnter it on the reset page within 10 minutes. Never share this code with anyone.`,
    removeKeyboard,
  );
}
