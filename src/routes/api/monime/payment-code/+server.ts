import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  cancelMonimePaymentCode,
  createCheckoutHold,
  createPaymentCode,
  fetchPaymentCodeFromMonime,
  findPendingHold,
  listRecentReplacedHolds,
  parsePrivateIssueQty,
  parseSelectedTickets,
  privateIssueChargeCents,
  privateIssueFeeTotal,
  PRIVATE_ISSUE_FEE_NLE,
  PRIVATE_ISSUE_MAX_QTY,
  publicPaymentCode,
  recordPendingPrivateIssuePayment,
  updateHold,
  validateCheckoutQuote,
  type ReplacedHold,
} from "$lib/server/payments";
import { assertPrivateEventOwnedByUser, canIssuePrivateTickets } from "$lib/server/events";
import { getServerSupabase } from "$lib/server/db";
import { getLedgerKey } from "$lib/server/wallet";
import { normalizeSlPhone } from "$lib/server/auth/phone";
import {
  formatSlPhone,
  slPaymentMethodForPhone,
  type SlPaymentMethod,
} from "$lib/slPhone";
import { ensureGuestCheckoutId } from "$lib/server/auth/guestCheckout";

interface PaymentCodeRequest {
  name: string;
  amount: { currency: string; value: number };
  mode?: "one_time" | "recurrent";
  duration?: string;
  authorizedProviders?: string[];
  authorizedPhoneNumber?: string;
  metadata?: Record<string, unknown>;
  reference?: string;
}

function codeIdOf(data: unknown): string {
  const id = (data as { id?: unknown } | null)?.id;
  return typeof id === "string" ? id : "";
}

const SETTLED_CODE_STATUSES = new Set([
  "completed",
  "paid",
  "cancelled",
  "expired",
  "failed",
]);

const FINISH_CODE_MESSAGE =
  "Your previous payment code is still active. Finish that payment or wait for it to expire, then try again.";
const WAIT_CODE_MESSAGE =
  "A previous payment code for this event is still active. Wait for it to expire, then try again.";
const PROCESSED_CODE_MESSAGE =
  "A previous payment for this event is still being confirmed. Wait for it to finish, then try again.";

function sameSelection(
  holdTickets: unknown,
  quoteTickets: Record<string, number>
): boolean {
  const selected = parseSelectedTickets(holdTickets);
  if (!selected) return false;
  const left = Object.keys(selected).sort();
  const right = Object.keys(quoteTickets).sort();
  if (left.length !== right.length) return false;
  return left.every(
    (key, index) => key === right[index] && selected[key] === quoteTickets[right[index]]
  );
}

function holdMatchesQuote(
  row: ReplacedHold,
  quote: { selected: Record<string, number>; chargeCents: number },
  paymentMethod: string,
  phone: string | undefined,
  remotePhone: unknown
): boolean {
  if (row.paymentMethod !== paymentMethod) return false;
  if (!sameSelection(row.selectedTickets, quote.selected)) return false;
  if (Math.round(Number(row.amount) * 100) !== quote.chargeCents) return false;
  const previousPhone = formatSlPhone(String(remotePhone || ""));
  const nextPhone = formatSlPhone(String(phone || ""));
  if (previousPhone && nextPhone && previousPhone !== nextPhone) return false;
  return true;
}

function codeStatus(code: Record<string, unknown> | null): string {
  return String(code?.status || "").toLowerCase();
}

function ussdOf(code: Record<string, unknown> | null): string {
  const value = code?.ussdCode;
  return typeof value === "string" ? value.trim() : "";
}

function expiresInSeconds(code: Record<string, unknown> | null): number | undefined {
  const raw = code?.expireTime;
  if (typeof raw !== "string" && typeof raw !== "number") return undefined;
  const end = new Date(raw).getTime();
  if (!Number.isFinite(end)) return undefined;
  const seconds = Math.floor((end - Date.now()) / 1000);
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined;
  return seconds;
}

const MONIME_META_VALUE_MAX = 100;

function clipMeta(value: unknown, max = MONIME_META_VALUE_MAX): string {
  return String(value ?? "").trim().slice(0, max);
}

/** Short marketplace metadata for Monime. Ticket JSON stays on the hold. */
function marketplaceMonimeMetadata(input: {
  eventId: string;
  holdId: string;
  buyerId: string;
  paymentMethod: string;
  buyerName?: unknown;
  phone?: unknown;
}): Record<string, string> {
  const metadata: Record<string, string> = {
    event_id: input.eventId,
    hold_id: input.holdId,
    buyer_id: input.buyerId,
    payment_method: input.paymentMethod,
  };
  const buyerName = clipMeta(input.buyerName);
  if (buyerName) metadata.buyer_name = buyerName;
  const phone = clipMeta(input.phone);
  if (phone) metadata.phone = phone;
  return metadata;
}

/** Private-issue keys Monime still needs at fulfill time. */
function privateIssueMonimeMetadata(input: {
  eventId: string;
  buyerId: string;
  qty: string;
  feeEach: string;
  feeTotal: string;
  paymentMethod: string;
  eventName?: unknown;
  phone?: unknown;
}): Record<string, string> {
  const metadata: Record<string, string> = {
    purpose: "private_issue",
    event_id: input.eventId,
    buyer_id: input.buyerId,
    qty: input.qty,
    fee_each: input.feeEach,
    fee_total: input.feeTotal,
    payment_method: input.paymentMethod,
  };
  const eventName = clipMeta(input.eventName);
  if (eventName) metadata.event_name = eventName;
  const phone = clipMeta(input.phone);
  if (phone) metadata.phone = phone;
  return metadata;
}

export const POST: RequestHandler = async ({ request, locals, cookies }) => {
  const userId = locals.userId;

  try {
    const body: PaymentCodeRequest = await request.json();
    const paymentMethod = String(body.metadata?.payment_method || "orange_money");
    const isPrivateIssue = body.metadata?.purpose === "private_issue";

    if (isPrivateIssue && !userId) {
      return json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    const privateOwnerId = userId || "";

    const buyerId = userId || ensureGuestCheckoutId(cookies);
    if (!isPrivateIssue && !userId) {
      const guestName = String(body.metadata?.buyer_name || "").trim();
      if (guestName.length < 2) {
        return json(
          { success: false, error: "Enter your name to continue." },
          { status: 400 }
        );
      }
    }

    const metadata: Record<string, unknown> = {
      ...(body.metadata || {}),
      buyer_id: buyerId,
    };

    let holdId: string | null = null;
    let privateIssue: { eventId: string; qty: number } | null = null;
    let authorizedPhoneNumber: string | undefined;

    if (!isPrivateIssue) {
      const typedPhone = String(
        body.metadata?.phone || body.authorizedPhoneNumber || ""
      ).trim();
      const normalized = normalizeSlPhone(typedPhone);
      if (!normalized.ok) {
        return json(
          { success: false, error: normalized.error },
          { status: 400 }
        );
      }
      authorizedPhoneNumber = normalized.e164;

      if (paymentMethod !== "orange_money" && paymentMethod !== "afrimoney") {
        return json(
          {
            success: false,
            error: "Choose Orange Money or Afrimoney.",
          },
          { status: 400 }
        );
      }

      const phoneNetwork = slPaymentMethodForPhone(authorizedPhoneNumber);
      if (phoneNetwork !== paymentMethod) {
        const chosen = paymentMethod as SlPaymentMethod;
        const error =
          phoneNetwork === "orange_money"
            ? "This number is an Orange Money number. Switch to Orange Money or enter an Afrimoney number."
            : phoneNetwork === "afrimoney"
              ? "This number is an Afrimoney number. Switch to Afrimoney or enter an Orange Money number."
              : `This number does not match ${chosen === "afrimoney" ? "Afrimoney" : "Orange Money"}.`;
        return json(
          { success: false, error, code: "phone_provider_mismatch" },
          { status: 400 }
        );
      }
    }

    if (isPrivateIssue) {
      const qty = parsePrivateIssueQty(body.metadata?.qty);
      if (qty === null) {
        return json(
          {
            success: false,
            error: `Quantity must be a whole number from 1 to ${PRIVATE_ISSUE_MAX_QTY}`,
          },
          { status: 400 }
        );
      }
      const eventId = String(body.metadata?.event_id || "").trim();
      if (!eventId) {
        return json(
          { success: false, error: "Event not found or unauthorized" },
          { status: 403 }
        );
      }
      const check = await assertPrivateEventOwnedByUser(eventId, privateOwnerId);
      if (!check.ok) {
        return json({ success: false, error: check.error }, { status: check.status });
      }
      const { data: privateEvent } = await getServerSupabase()
        .from("events")
        .select("event_visibility, sales_state, date, time, end_time")
        .eq("id", eventId)
        .maybeSingle();
      if (!canIssuePrivateTickets(privateEvent)) {
        return json(
          { success: false, error: "Private tickets are not open for this event." },
          { status: 409 }
        );
      }
      if (
        body.amount?.currency !== "SLE" ||
        Number(body.amount?.value) !== privateIssueChargeCents(qty)
      ) {
        return json(
          {
            success: false,
            error: "The amount does not match the private issue fee. Refresh the page and try again.",
            code: "price_changed",
          },
          { status: 409 }
        );
      }
      metadata.qty = String(qty);
      metadata.fee_each = String(PRIVATE_ISSUE_FEE_NLE);
      metadata.fee_total = String(privateIssueFeeTotal(qty));
      privateIssue = { eventId, qty };
    } else {
      const eventId = String(body.metadata?.event_id || "").trim();
      const pending = eventId
        ? await findPendingHold({ eventId, buyerId })
        : null;

      if (pending && !pending.payment_code_id && pending.payment_method !== paymentMethod) {
        await updateHold(pending.id, { payment_method: paymentMethod });
        pending.payment_method = paymentMethod;
      }

      if (pending?.payment_code_id) {
        let remote: Record<string, unknown> | null = null;
        try {
          remote = await fetchPaymentCodeFromMonime(pending.payment_code_id);
        } catch (err) {
          console.warn("[payment-code] could not read pending code", err);
        }
        const status = codeStatus(remote);
        const ussd = ussdOf(remote);
        if (
          remote &&
          ussd &&
          !SETTLED_CODE_STATUSES.has(status) &&
          remote.enable !== false
        ) {
          const seconds = expiresInSeconds(remote);
          return json(
            {
              success: false,
              error: FINISH_CODE_MESSAGE,
              code: "previous_code_active",
              paymentCodeId: pending.payment_code_id,
              ussdCode: ussd,
              paymentMethod: pending.payment_method,
              ...(seconds ? { expiresInSeconds: seconds } : {}),
            },
            { status: 409 }
          );
        }
      }

      let quoteEventId = eventId;
      let replacedCodeIds: string[] = [];
      let quote = {
        selected: parseSelectedTickets(body.metadata?.selected_tickets) || {},
        chargeCents: Number(body.amount?.value) || 0,
      };
      if (pending) {
        holdId = pending.id;
        metadata.hold_id = pending.id;
        quoteEventId = pending.event_id;
        quote = {
          selected: parseSelectedTickets(pending.selected_tickets) || {},
          chargeCents: Math.round(Number(pending.amount) * 100),
        };
      } else {
        const checked = await validateCheckoutQuote({
          metadata: body.metadata,
          amount: body.amount,
        });
        if (!checked.ok) {
          return json(
            { success: false, error: checked.message, code: checked.code },
            { status: 409 }
          );
        }
        quote = { selected: checked.selected, chargeCents: checked.chargeCents };

        const hold = await createCheckoutHold({
          eventId: checked.eventId,
          buyerId,
          selectedTickets: checked.selected,
          amount: checked.chargeCents / 100,
          paymentMethod,
        });
        if (!hold.ok) {
          return json(
            { success: false, error: hold.message, code: hold.code },
            { status: 409 }
          );
        }
        holdId = hold.holdId;
        metadata.hold_id = hold.holdId;
        quoteEventId = checked.eventId;
        replacedCodeIds = hold.replacedCodeIds;
      }

      // The buyer's earlier code for this event would buy the same ticket twice.
      const recent = await listRecentReplacedHolds({
        eventId: quoteEventId,
        buyerId,
      });
      const byCode = new Map(recent.map((row) => [row.paymentCodeId, row]));
      const codeIds = [
        ...new Set([
          ...replacedCodeIds,
          ...recent.map((row) => row.paymentCodeId),
        ]),
      ];

      let anyProcessed = false;
      let blocking: {
        codeId: string;
        status: string;
        row?: ReplacedHold;
        code: Record<string, unknown> | null;
        matches: boolean;
      } | null = null;

      for (const oldCodeId of codeIds) {
        let cancelled: Awaited<ReturnType<typeof cancelMonimePaymentCode>> | null = null;
        try {
          cancelled = await cancelMonimePaymentCode(oldCodeId);
        } catch (err) {
          console.warn(
            "[payment-code] could not cancel replaced code",
            oldCodeId,
            err
          );
        }
        if (cancelled?.ok || cancelled?.status === 404) continue;

        let remote: Record<string, unknown> | null = null;
        try {
          remote = await fetchPaymentCodeFromMonime(oldCodeId);
        } catch (err) {
          console.warn(
            "[payment-code] could not read replaced code",
            oldCodeId,
            err
          );
        }
        const status = codeStatus(remote);
        if (remote && (SETTLED_CODE_STATUSES.has(status) || remote.enable === false)) {
          continue;
        }

        console.warn(
          "[payment-code] could not cancel replaced code",
          oldCodeId,
          cancelled?.status,
          cancelled?.error
        );
        if (status === "processed" || status === "processing") anyProcessed = true;
        const row = byCode.get(oldCodeId);
        const matches = Boolean(
          row &&
            holdMatchesQuote(
              row,
              quote,
              paymentMethod,
              authorizedPhoneNumber,
              remote?.authorizedPhoneNumber
            )
        );
        if (!blocking || (matches && !blocking.matches)) {
          blocking = { codeId: oldCodeId, status, row, code: remote, matches };
        }
      }

      if (blocking) {
        await updateHold(holdId, {
          status: "failed",
          error: "previous_code_active",
        });
        const ussd = ussdOf(blocking.code);
        const quoteMatch = Boolean(blocking.matches && blocking.row);
        const message = quoteMatch
          ? FINISH_CODE_MESSAGE
          : anyProcessed
            ? PROCESSED_CODE_MESSAGE
            : WAIT_CODE_MESSAGE;
        const seconds = quoteMatch ? expiresInSeconds(blocking.code) : undefined;
        return json(
          {
            success: false,
            error: message,
            code: "previous_code_active",
            ...(quoteMatch && blocking.row && ussd
              ? {
                  paymentCodeId: blocking.codeId,
                  ussdCode: ussd,
                  paymentMethod: blocking.row.paymentMethod,
                  ...(seconds ? { expiresInSeconds: seconds } : {}),
                }
              : {}),
          },
          { status: 409 }
        );
      }
    }

    const monimeMetadata = isPrivateIssue
      ? privateIssueMonimeMetadata({
          eventId: privateIssue?.eventId || String(metadata.event_id || ""),
          buyerId: privateOwnerId,
          qty: String(metadata.qty || ""),
          feeEach: String(metadata.fee_each || ""),
          feeTotal: String(metadata.fee_total || ""),
          paymentMethod,
          eventName: metadata.event_name,
          phone: metadata.phone,
        })
      : marketplaceMonimeMetadata({
          eventId: String(metadata.event_id || ""),
          holdId: String(holdId || metadata.hold_id || ""),
          buyerId,
          paymentMethod,
          buyerName: body.metadata?.buyer_name,
          phone: authorizedPhoneNumber || body.metadata?.phone,
        });

    const safeBody = { ...body };
    delete safeBody.authorizedPhoneNumber;
    const result = await createPaymentCode({
      ...safeBody,
      metadata: monimeMetadata,
      ...(!isPrivateIssue && authorizedPhoneNumber
        ? { authorizedPhoneNumber }
        : {}),
    });

    if (!result.ok) {
      if (holdId) {
        await updateHold(holdId, { status: "failed", error: result.error });
      }
      return json(
        {
          success: false,
          error: result.error,
          isInfrastructureError: result.isInfrastructureError,
        },
        { status: result.status }
      );
    }

    const codeId = codeIdOf(result.data);
    if (holdId && codeId) {
      await updateHold(holdId, { payment_code_id: codeId });
    }
    if (privateIssue && codeId) {
      const { error } = await recordPendingPrivateIssuePayment({
        paymentCodeId: codeId,
        eventId: privateIssue.eventId,
        userId: privateOwnerId,
        ledgerKey: getLedgerKey(locals) || `user:${privateOwnerId}`,
        qty: privateIssue.qty,
        paymentMethod,
      });
      if (error) console.error("[payment-code] pending private issue row", error);
    }

    const publicCode = publicPaymentCode(result.data);
    if (!publicCode?.ussdCode) {
      if (holdId) {
        await updateHold(holdId, {
          status: "failed",
          error: "Payment code response was incomplete",
        });
      }
      return json(
        { success: false, error: "Failed to create payment code" },
        { status: 502 }
      );
    }
    return json({ success: true, data: publicCode });
  } catch (error) {
    return json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to create payment code",
      },
      { status: 500 }
    );
  }
};
