import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  fetchPaymentCodeFromMonime,
  fulfilPrivateIssuePayment,
  fulfillPaymentCode,
  getMonimeWebhookSecret,
  markPaymentCodeEnded,
  rememberReceiptKeysFromPayment,
  rememberResolvedReceiptKeys,
  verifyMonimeWebhookSignature,
} from "$lib/server/payments";

/**
 * Monime payment-code webhook (roadmap 5.4 / FR-34 / FR-35).
 * Auth: Monime-Signature + MONIME_WEBHOOK_SECRET (no session).
 * processed/completed: create the tickets (marketplace order or private issue).
 * Any other payment_code event: read the code status from Monime and record
 * cancelled or expired codes.
 */
export const POST: RequestHandler = async ({ request }) => {
  const secret = getMonimeWebhookSecret();
  if (!secret) {
    return json(
      { success: false, error: "Webhook secret not configured" },
      { status: 500 }
    );
  }

  const rawBody = await request.text();
  const signature =
    request.headers.get("monime-signature") ||
    request.headers.get("Monime-Signature") ||
    "";

  let payload: Record<string, unknown>;
  try {
    payload = verifyMonimeWebhookSignature(rawBody, signature, secret);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Invalid webhook signature";
    return json({ success: false, error: message }, { status: 401 });
  }

  const event = payload.event as { name?: string; id?: string } | undefined;
  const eventName = event?.name || "";
  const object = payload.object as { id?: string } | undefined;
  const data = (payload.data as Record<string, unknown> | undefined) || null;

  if (eventName.startsWith("payment.") && !eventName.startsWith("payment_code.")) {
    const paymentId =
      (typeof object?.id === "string" && object.id) ||
      (typeof data?.id === "string" && data.id) ||
      "";
    try {
      if (paymentId) await rememberReceiptKeysFromPayment(paymentId);
      return json({ success: true, event: eventName, receiptOnly: true });
    } catch (error) {
      console.error(
        "Monime payment receipt capture failed:",
        error instanceof Error ? error.message : error
      );
      return json({ success: false, error: "Payment receipt capture failed" }, { status: 500 });
    }
  }

  if (!eventName.startsWith("payment_code.")) {
    return json({ success: true, ignored: true, event: eventName });
  }

  const paymentCodeId =
    (typeof object?.id === "string" && object.id) ||
    (typeof data?.id === "string" && data.id) ||
    "";

  if (!paymentCodeId) {
    return json(
      { success: false, error: "Missing payment code id" },
      { status: 400 }
    );
  }

  try {
    const isPaymentEvent =
      eventName === "payment_code.processed" ||
      eventName === "payment_code.completed";

    if (!isPaymentEvent) {
      const code = await fetchPaymentCodeFromMonime(paymentCodeId);
      const status = String(code?.status || "").toLowerCase();
      if (status === "cancelled" || status === "expired") {
        await markPaymentCodeEnded(paymentCodeId, status);
      }
      return json({ success: true, event: eventName, status: status || null });
    }

    let metadata =
      (data?.metadata as Record<string, unknown> | null | undefined) ?? null;
    if (!metadata?.purpose && !metadata?.event_id) {
      const remote = await fetchPaymentCodeFromMonime(paymentCodeId);
      metadata = (remote?.metadata as Record<string, unknown> | undefined) ?? metadata;
    }

    if (data) {
      await rememberResolvedReceiptKeys(
        paymentCodeId,
        data,
        metadata?.payment_method ? String(metadata.payment_method) : null
      );
    }

    if (metadata?.purpose === "private_issue") {
      const result = await fulfilPrivateIssuePayment({ paymentCodeId });
      if (result.success) {
        return json({ success: true, privateIssue: true, qty: result.qty });
      }
      if (result.notCompleted) {
        // "processed" can arrive before the code reads completed; the completed event follows.
        return json({ success: true, pending: true });
      }
      if (result.status < 500) {
        return json({ success: true, ignored: true, error: result.error });
      }
      return json({ success: false, error: result.error }, { status: 500 });
    }

    const result = await fulfillPaymentCode({
      paymentCodeId,
      metadata,
      data,
    });

    if (!result.ok) {
      return json(
        { success: false, error: result.error },
        { status: result.status || 500 }
      );
    }

    if (result.skipped) {
      return json({
        success: true,
        skipped: true,
        reason: result.reason,
      });
    }

    return json({
      success: true,
      orderId: result.orderId,
      orderNumber: result.orderNumber,
    });
  } catch (error) {
    console.error("Monime webhook fulfill error:", error);
    return json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Webhook fulfill failed",
      },
      { status: 500 }
    );
  }
};
