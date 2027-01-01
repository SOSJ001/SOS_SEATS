import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  fetchPaymentCodeFromMonime,
  paymentCodeSettled,
  publicPaymentCodeStatus,
  rememberResolvedReceiptKeys,
} from "$lib/server/payments";
import { checkoutBuyerId } from "$lib/server/auth/guestCheckout";

/** Status of a payment code the signed-in user or guest checkout created. */
export const GET: RequestHandler = async ({ url, locals, cookies }) => {
  const buyerId = checkoutBuyerId(locals.userId, cookies);
  if (!buyerId) {
    return json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const codeId = url.searchParams.get("codeId");
  if (!codeId) {
    return json(
      { success: false, error: "Payment code ID required" },
      { status: 400 }
    );
  }

  try {
    const code = await fetchPaymentCodeFromMonime(codeId);
    const meta = (code?.metadata || {}) as Record<string, unknown>;
    if (!code || String(meta.buyer_id || "") !== buyerId) {
      return json({ success: false, error: "Not found" }, { status: 404 });
    }
    if (paymentCodeSettled(code.status)) {
      await rememberResolvedReceiptKeys(
        codeId,
        code,
        meta.payment_method ? String(meta.payment_method) : null
      );
    }
    const safeCode = publicPaymentCodeStatus(code);
    if (!safeCode) {
      return json({ success: false, error: "Not found" }, { status: 404 });
    }
    return json({ success: true, data: safeCode });
  } catch (error) {
    console.error("Payment code status error:", error);
    return json(
      { success: false, error: "Failed to get payment code status" },
      { status: 500 }
    );
  }
};
