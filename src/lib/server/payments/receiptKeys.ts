/**
 * SMS receipt keys from Monime.
 * channel_reference stores the Monime order number for Orange Money and AfriMoney.
 * channel_reference_alt stores the mobile money operator transaction ID
 * (Orange MP-style reference, or the AfriMoney transaction ID).
 * Do not import from client components.
 */
import { getServerSupabase } from "$lib/server/db";
import { normalizeSlPhone } from "$lib/server/auth/phone";
import { findHoldForPaymentCode } from "./checkoutHolds";
import { fetchPaymentCodeFromMonime } from "./fetchPaymentCode";
import { fetchPaymentFromMonime } from "./fetchPayment";

export type ReceiptKeys = {
  channelReference: string | null;
  channelReferenceAlt: string | null;
  payerMsisdn: string | null;
};

const ORANGE_TRANSACTION_ID = /^MP[A-Z0-9]{6}\.[A-Z0-9]{4}\.[A-Z0-9]{6}$/;
const MONIME_ORDER_NUMBER = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export function normalizeChannelReference(raw: unknown): string | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return normalizeChannelReference(String(Math.trunc(raw)));
  }
  if (typeof raw !== "string") return null;
  const value = raw.trim().toUpperCase();
  return value || null;
}

export function normalizePayerMsisdn(raw: unknown): string | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return normalizePayerMsisdn(String(Math.trunc(raw)));
  }
  if (typeof raw !== "string" || !raw.trim()) return null;
  const normalized = normalizeSlPhone(raw);
  return normalized.ok ? normalized.e164 : null;
}

export function isOrangeTransactionId(raw: unknown): boolean {
  const value = normalizeChannelReference(raw);
  return Boolean(value && ORANGE_TRANSACTION_ID.test(value));
}

export function normalizeMonimeOrderNumber(raw: unknown): string | null {
  const value = normalizeChannelReference(raw);
  if (!value) return null;
  const compact = value.replace(/-/g, "");
  if (!/^[A-Z0-9]{12}$/.test(compact)) return null;
  const formatted = `${compact.slice(0, 4)}-${compact.slice(4, 8)}-${compact.slice(8, 12)}`;
  return MONIME_ORDER_NUMBER.test(formatted) ? formatted : null;
}

export function isMerchantReference(raw: unknown): boolean {
  const value = normalizeChannelReference(raw);
  return Boolean(value && value.startsWith("SOS_SEATS_"));
}

function isMaskedPhone(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  return /[*]/.test(raw) || /x{3,}/i.test(raw);
}

function processedRecord(data: unknown): Record<string, unknown> | null {
  const rec = asRecord(data);
  return (
    asRecord(rec?.processedPaymentData) ||
    asRecord(asRecord(rec?.result)?.processedPaymentData)
  );
}

function paymentIdFrom(data: unknown): string {
  const processed = processedRecord(data);
  const rec = asRecord(data);
  const raw = processed?.paymentId ?? rec?.paymentId;
  return typeof raw === "string" ? raw.trim() : "";
}

function paymentCodeIdFromPayment(payment: Record<string, unknown> | null): string {
  let node = asRecord(payment?.ownershipGraph) || asRecord(payment?.owner);
  for (let depth = 0; node && depth < 6; depth += 1) {
    const owner = asRecord(node.owner) || node;
    const type = String(owner.type || "").trim();
    const id = typeof owner.id === "string" ? owner.id.trim() : "";
    if (type === "payment_code" && id) return id;
    node = asRecord(owner.owner);
  }
  return "";
}

function walletFrom(paymentMethod: string | null | undefined, providerId: unknown): string {
  const method = String(paymentMethod || "").trim();
  if (method === "afrimoney" || method === "orange_money") return method;
  const provider = String(providerId || "").trim();
  if (provider === "m18") return "afrimoney";
  return "orange_money";
}

function unmaskedPhone(...values: unknown[]): string | null {
  for (const value of values) {
    if (isMaskedPhone(value)) continue;
    const phone = normalizePayerMsisdn(value);
    if (phone) return phone;
  }
  return null;
}

/** Operator transaction ID. Orange must be the MP-style reference. AfriMoney keeps the operator value Monime returns. */
function operatorTransactionId(
  wallet: string,
  processedRef: string | null,
  paymentRef: string | null,
  orderNumber: string | null
): string | null {
  const candidates = [processedRef, paymentRef];
  for (const ref of candidates) {
    if (!ref || isMerchantReference(ref)) continue;
    if (orderNumber && normalizeMonimeOrderNumber(ref) === orderNumber) continue;
    if (wallet === "orange_money") {
      if (isOrangeTransactionId(ref)) return ref;
      continue;
    }
    return ref;
  }
  return null;
}

/**
 * channelReference is the Monime order number for both wallets.
 * channelReferenceAlt is the operator transaction ID.
 */
function keysFromSources(input: {
  paymentMethod: string;
  code: Record<string, unknown> | null;
  processed: Record<string, unknown> | null;
  payment: Record<string, unknown> | null;
}): ReceiptKeys {
  const channel = asRecord(input.processed?.channelData);
  const paymentChannel = asRecord(input.payment?.channel);
  const metadata = asRecord(input.code?.metadata);
  const wallet = walletFrom(input.paymentMethod, channel?.providerId ?? paymentChannel?.provider);
  const processedRef = normalizeChannelReference(channel?.reference);
  const paymentRef = normalizeChannelReference(paymentChannel?.reference);
  const orderNumber =
    normalizeMonimeOrderNumber(input.processed?.orderNumber) ||
    normalizeMonimeOrderNumber(input.payment?.orderNumber);

  const payerMsisdn = unmaskedPhone(
    channel?.accountId,
    paymentChannel?.phoneNumber,
    paymentChannel?.accountNumber,
    input.code?.authorizedPhoneNumber,
    metadata?.phone
  );

  return {
    channelReference: orderNumber,
    channelReferenceAlt: operatorTransactionId(
      wallet,
      processedRef,
      paymentRef,
      orderNumber
    ),
    payerMsisdn,
  };
}

/** Read receipt keys already present on a webhook or payment-code payload. */
export function parseReceiptKeys(
  data: unknown,
  paymentMethod?: string | null
): ReceiptKeys {
  const rec = asRecord(data);
  return keysFromSources({
    paymentMethod: String(paymentMethod || ""),
    code: rec,
    processed: processedRecord(data),
    payment: null,
  });
}

function mergeReceiptKeys(primary: ReceiptKeys, fallback: ReceiptKeys | null): ReceiptKeys {
  return {
    channelReference: primary.channelReference || fallback?.channelReference || null,
    channelReferenceAlt: primary.channelReferenceAlt || fallback?.channelReferenceAlt || null,
    payerMsisdn: primary.payerMsisdn || fallback?.payerMsisdn || null,
  };
}

async function readRememberedReceiptKeys(
  paymentCodeId: string
): Promise<ReceiptKeys | null> {
  const id = String(paymentCodeId || "").trim();
  if (!id) return null;
  const { data, error } = await getServerSupabase()
    .from("checkout_holds")
    .select(
      "receipt_channel_reference, receipt_channel_reference_alt, receipt_payer_msisdn"
    )
    .eq("payment_code_id", id)
    .maybeSingle();
  if (error) {
    console.error("remembered receipt lookup failed", error.message);
    return null;
  }
  if (!data) return null;
  // receipt_channel_reference holds the Monime order number.
  // A legacy Orange hold may still have the MP id in that column.
  const channelReference = normalizeMonimeOrderNumber(data.receipt_channel_reference);
  const legacyOrangeId = isOrangeTransactionId(data.receipt_channel_reference)
    ? normalizeChannelReference(data.receipt_channel_reference)
    : null;
  const channelReferenceAlt =
    normalizeChannelReference(data.receipt_channel_reference_alt) || legacyOrangeId;
  const payerMsisdn = normalizePayerMsisdn(data.receipt_payer_msisdn);
  if (!channelReference && !channelReferenceAlt && !payerMsisdn) return null;
  return {
    channelReference,
    channelReferenceAlt:
      channelReferenceAlt && channelReferenceAlt !== channelReference
        ? channelReferenceAlt
        : null,
    payerMsisdn,
  };
}

/**
 * Save receipt keys from a processed webhook or payment-code payload onto the
 * hold. Completed reads drop processedPaymentData, so the hold is the copy
 * fulfill uses after checkout sees status completed.
 */
export async function rememberReceiptKeys(
  paymentCodeId: string,
  data: Record<string, unknown> | null | undefined,
  paymentMethod?: string | null
): Promise<void> {
  const id = String(paymentCodeId || "").trim();
  if (!id || !data) return;

  const metadata = asRecord(data.metadata);
  const hold = await findHoldForPaymentCode(
    id,
    metadata?.hold_id ? String(metadata.hold_id) : null
  );
  const method = String(
    paymentMethod || hold?.payment_method || metadata?.payment_method || ""
  ).trim();
  const keys = parseReceiptKeys(data, method || null);
  const paymentId = paymentIdFrom(data);
  if (
    !keys.channelReference &&
    !keys.channelReferenceAlt &&
    !keys.payerMsisdn &&
    !paymentId
  ) {
    return;
  }

  if (hold) {
    const patch: {
      receipt_channel_reference?: string | null;
      receipt_channel_reference_alt?: string;
      receipt_payer_msisdn?: string;
      receipt_payment_id?: string;
    } = {};
    const { data: current } = await getServerSupabase()
      .from("checkout_holds")
      .select(
        "receipt_channel_reference, receipt_channel_reference_alt, receipt_payer_msisdn, receipt_payment_id, order_id"
      )
      .eq("id", hold.id)
      .maybeSingle();
    if (paymentId && !current?.receipt_payment_id) {
      patch.receipt_payment_id = paymentId;
    }
    const rememberedPrimary = current?.receipt_channel_reference
      ? String(current.receipt_channel_reference)
      : "";
    const rememberedAlt = current?.receipt_channel_reference_alt
      ? String(current.receipt_channel_reference_alt)
      : "";
    const legacyOrangeId = isOrangeTransactionId(rememberedPrimary)
      ? normalizeChannelReference(rememberedPrimary)
      : null;
    // receipt_channel_reference stores the Monime order number.
    if (keys.channelReference && (!rememberedPrimary || legacyOrangeId)) {
      patch.receipt_channel_reference = keys.channelReference;
    }
    // receipt_channel_reference_alt stores the operator transaction ID.
    const nextAlt = keys.channelReferenceAlt || legacyOrangeId;
    if (nextAlt && !rememberedAlt && nextAlt !== (patch.receipt_channel_reference || rememberedPrimary)) {
      patch.receipt_channel_reference_alt = nextAlt;
    } else if (legacyOrangeId && !rememberedAlt) {
      patch.receipt_channel_reference_alt = legacyOrangeId;
    }
    if (keys.payerMsisdn && !current?.receipt_payer_msisdn) {
      patch.receipt_payer_msisdn = keys.payerMsisdn;
    }
    if (Object.keys(patch).length) {
      const { error } = await getServerSupabase()
        .from("checkout_holds")
        .update(patch)
        .eq("id", hold.id);
      if (error) console.error("remember receipt keys failed", error.message);
    }
    if (current?.order_id) {
      await attachReceiptKeys(String(current.order_id), keys);
    }
    return;
  }

  const { data: order } = await getServerSupabase()
    .from("orders")
    .select("id")
    .eq("transaction_hash", id)
    .limit(1)
    .maybeSingle();
  if (order?.id) await attachReceiptKeys(String(order.id), keys);
}

async function readRememberedPaymentId(paymentCodeId: string): Promise<string> {
  const id = String(paymentCodeId || "").trim();
  if (!id) return "";
  const { data, error } = await getServerSupabase()
    .from("checkout_holds")
    .select("receipt_payment_id")
    .eq("payment_code_id", id)
    .maybeSingle();
  if (error) {
    console.error("remembered payment id lookup failed", error.message);
    return "";
  }
  return typeof data?.receipt_payment_id === "string"
    ? data.receipt_payment_id.trim()
    : "";
}

/**
 * Resolve receipt keys from Monime, including a saved payment id, then store
 * them on the hold. Completed payment-code reads drop processedPaymentData.
 */
export async function rememberResolvedReceiptKeys(
  paymentCodeId: string,
  data: Record<string, unknown> | null | undefined,
  paymentMethod?: string | null
): Promise<void> {
  const id = String(paymentCodeId || "").trim();
  if (!id) return;
  await rememberReceiptKeys(id, data, paymentMethod);
  const keys = await resolveReceiptKeys(data, id, paymentMethod);
  const paymentId =
    paymentIdFrom(data) || (await readRememberedPaymentId(id));
  await rememberReceiptKeys(
    id,
    {
      ...(asRecord(data) || {}),
      processedPaymentData: {
        ...(processedRecord(data) || {}),
        paymentId: paymentId || undefined,
        orderNumber: keys.channelReference,
        channelData: {
          providerId: paymentMethod === "afrimoney" ? "m18" : "m17",
          accountId: keys.payerMsisdn,
          reference: keys.channelReferenceAlt,
        },
      },
    },
    paymentMethod
  );
}

/**
 * Capture receipt keys from a payment webhook. Payment events carry the
 * payment id even after the payment code has completed.
 */
export async function rememberReceiptKeysFromPayment(
  paymentId: string
): Promise<void> {
  const id = String(paymentId || "").trim();
  if (!id) return;
  const payment = await fetchPaymentFromMonime(id);
  if (!payment) return;
  const paymentCodeId = paymentCodeIdFromPayment(payment);
  if (!paymentCodeId) return;
  const channel = asRecord(payment.channel);
  const provider = String(channel?.provider || "").trim();
  await rememberResolvedReceiptKeys(
    paymentCodeId,
    {
      paymentId: id,
      processedPaymentData: {
        paymentId: id,
        orderNumber: payment.orderNumber,
        channelData: {
          providerId: provider,
          accountId: channel?.phoneNumber || channel?.accountNumber,
          reference: channel?.reference,
        },
      },
    },
    provider === "m18" ? "afrimoney" : provider === "m17" ? "orange_money" : null
  );
}

/**
 * Read the processed payload, then GET the payment code. If paymentId is
 * present, also GET the payment. Missing keys are allowed: ticket issue must
 * not fail because a receipt field is absent.
 */
export async function resolveReceiptKeys(
  data: Record<string, unknown> | null | undefined,
  paymentCodeId: string,
  paymentMethod?: string | null
): Promise<ReceiptKeys> {
  const remote = (await fetchPaymentCodeFromMonime(paymentCodeId)) || null;
  const processed = processedRecord(data) || processedRecord(remote);
  const rememberedPaymentId = await readRememberedPaymentId(paymentCodeId);
  const paymentId =
    (typeof processed?.paymentId === "string" ? processed.paymentId.trim() : "") ||
    rememberedPaymentId;
  const payment = paymentId ? await fetchPaymentFromMonime(paymentId) : null;
  const code = remote || asRecord(data);
  const keys = keysFromSources({
    paymentMethod: walletFrom(
      paymentMethod,
      asRecord(processed?.channelData)?.providerId
    ),
    code,
    processed,
    payment,
  });

  const paymentHappened = Boolean(processed) || Boolean(paymentId);
  if (
    paymentHappened &&
    (!keys.channelReference || !keys.channelReferenceAlt || !keys.payerMsisdn)
  ) {
    const channel = asRecord(processed?.channelData);
    const paymentChannel = asRecord(payment?.channel);
    const metadata = asRecord(code?.metadata);
    console.warn("Monime receipt keys missing", {
      paymentMethod: walletFrom(paymentMethod, channel?.providerId),
      emptySources: {
        processedAccountId: !unmaskedPhone(channel?.accountId),
        paymentPhone: !unmaskedPhone(
          paymentChannel?.phoneNumber,
          paymentChannel?.accountNumber
        ),
        authorizedPhoneNumber: !unmaskedPhone(code?.authorizedPhoneNumber),
        metadataPhone: !unmaskedPhone(metadata?.phone),
        merchantReference: !isMerchantReference(code?.reference),
        processedOrangeId: !isOrangeTransactionId(channel?.reference),
        paymentOrangeId: !isOrangeTransactionId(paymentChannel?.reference),
        orderNumber: !normalizeMonimeOrderNumber(
          processed?.orderNumber || payment?.orderNumber
        ),
        orderNumberPresent: Boolean(
          processed?.orderNumber || payment?.orderNumber
        ),
      },
      hasReference: Boolean(keys.channelReference),
      hasAltReference: Boolean(keys.channelReferenceAlt),
      hasPayer: Boolean(keys.payerMsisdn),
      hasProcessed: Boolean(processed),
      hasPaymentId: Boolean(paymentId),
      paymentRead: paymentId ? Boolean(payment) : false,
    });
  }
  return keys;
}

async function receiptValueTaken(
  value: string,
  orderId: string
): Promise<boolean> {
  const db = getServerSupabase();
  const quoted = `"${value.replace(/"/g, "")}"`;
  const { data, error } = await db
    .from("orders")
    .select("id")
    .or(`channel_reference.eq.${quoted},channel_reference_alt.eq.${quoted}`)
    .neq("id", orderId)
    .limit(1);
  if (error) {
    console.error("receipt value lookup failed", error.message);
    return true;
  }
  return Boolean(data?.length);
}

/**
 * Fill empty receipt columns on the order.
 * channel_reference is the Monime order number for Orange Money and AfriMoney.
 * channel_reference_alt is the mobile money operator transaction ID.
 * A legacy Orange MP id sitting in channel_reference is moved to channel_reference_alt
 * once the Monime order number is known. Never overwrite a stored order number
 * with empty or with a later different value.
 */
export async function attachReceiptKeys(
  orderId: string,
  keys: ReceiptKeys
): Promise<void> {
  if (!orderId) return;
  if (!keys.channelReference && !keys.channelReferenceAlt && !keys.payerMsisdn) {
    return;
  }

  const db = getServerSupabase();
  const { data: order, error } = await db
    .from("orders")
    .select("id, channel_reference, channel_reference_alt, payer_msisdn")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order) {
    console.error(
      "attachReceiptKeys lookup failed",
      error?.message || "order not found"
    );
    return;
  }

  const patch: {
    channel_reference?: string;
    channel_reference_alt?: string;
    payer_msisdn?: string;
  } = {};

  const storedPrimary = order.channel_reference ? String(order.channel_reference) : "";
  const storedAlt = order.channel_reference_alt ? String(order.channel_reference_alt) : "";
  const legacyOrangeId = isOrangeTransactionId(storedPrimary) ? storedPrimary : null;
  const orderNumber = normalizeMonimeOrderNumber(keys.channelReference);
  const replaceMerchantRef =
    Boolean(orderNumber) && isMerchantReference(storedPrimary);
  const replaceLegacyOrangeId = Boolean(orderNumber) && Boolean(legacyOrangeId);
  if (
    orderNumber &&
    (!storedPrimary || replaceMerchantRef || replaceLegacyOrangeId)
  ) {
    if (orderNumber === storedAlt) {
      console.warn("attachReceiptKeys skipped duplicate receipt value", { orderId });
    } else if (await receiptValueTaken(orderNumber, orderId)) {
      console.warn("attachReceiptKeys skipped receipt value already stored", { orderId });
    } else {
      patch.channel_reference = orderNumber;
    }
  }

  const nextAlt = keys.channelReferenceAlt || legacyOrangeId;
  if (nextAlt && !storedAlt) {
    const primary = patch.channel_reference || storedPrimary;
    if (nextAlt === primary && !patch.channel_reference) {
      console.warn("attachReceiptKeys skipped duplicate alt receipt value", { orderId });
    } else if (await receiptValueTaken(nextAlt, orderId)) {
      console.warn("attachReceiptKeys skipped alt receipt value already stored", { orderId });
    } else {
      patch.channel_reference_alt = nextAlt;
    }
  }

  if (keys.payerMsisdn && !order.payer_msisdn) {
    patch.payer_msisdn = keys.payerMsisdn;
  }
  if (!Object.keys(patch).length) return;

  const { error: updateError } = await db
    .from("orders")
    .update(patch)
    .eq("id", orderId);
  if (updateError) {
    console.error("attachReceiptKeys update failed", updateError.message);
  }
}

export async function resolveAndAttachReceiptKeys(
  orderId: string,
  data: Record<string, unknown> | null | undefined,
  paymentCodeId: string
): Promise<void> {
  try {
    const db = getServerSupabase();
    const { data: order } = await db
      .from("orders")
      .select("payment_method")
      .eq("id", orderId)
      .maybeSingle();
    const keys = mergeReceiptKeys(
      await resolveReceiptKeys(
        data,
        paymentCodeId,
        order?.payment_method ? String(order.payment_method) : null
      ),
      await readRememberedReceiptKeys(paymentCodeId)
    );
    await attachReceiptKeys(orderId, keys);
  } catch (err) {
    console.error(
      "resolveAndAttachReceiptKeys failed",
      err instanceof Error ? err.message : err
    );
  }
}
