import { json } from "@sveltejs/kit";
import {
  createCheckoutHold,
  findPendingHold,
  parseSelectedTickets,
  updateHold,
  validateCheckoutQuote,
} from "$lib/server/payments";
import { ensureGuestCheckoutId } from "$lib/server/auth/guestCheckout";

/** Store the buyer's quote as a pending checkout hold before a payment code exists. */
export async function POST({ request, locals, cookies }) {
  try {
    const body = await request.json();
    const buyerId = locals.userId || ensureGuestCheckoutId(cookies);
    const eventId = String(body?.eventId || body?.metadata?.event_id || "").trim();
    const paymentMethod = String(body?.paymentMethod || body?.metadata?.payment_method || "");
    if (paymentMethod !== "orange_money" && paymentMethod !== "afrimoney") {
      return json(
        { success: false, error: "Choose Orange Money or Afrimoney." },
        { status: 400 }
      );
    }

    const existing = eventId
      ? await findPendingHold({ eventId, buyerId })
      : null;
    if (existing) {
      const heldTickets = parseSelectedTickets(existing.selected_tickets) || {};
      const nextTickets =
        parseSelectedTickets(body?.selectedTickets || body?.metadata?.selected_tickets) ||
        {};
      const sameTickets =
        JSON.stringify(Object.entries(heldTickets).sort()) ===
        JSON.stringify(Object.entries(nextTickets).sort());
      const sameAmount =
        Math.round(Number(existing.amount) * 100) === Number(body?.amount?.value);
      if (
        !existing.payment_code_id &&
        sameTickets &&
        sameAmount &&
        existing.payment_method !== paymentMethod
      ) {
        await updateHold(existing.id, { payment_method: paymentMethod });
      }
      return json({
        success: true,
        holdId: existing.id,
        reused: true,
        selectedTickets: heldTickets,
        paymentMethod:
          !existing.payment_code_id && sameTickets && sameAmount
            ? paymentMethod
            : existing.payment_method,
      });
    }

    const quote = await validateCheckoutQuote({
      metadata: {
        event_id: eventId,
        selected_tickets: body?.selectedTickets || body?.metadata?.selected_tickets,
      },
      amount: body?.amount,
    });
    if (!quote.ok) {
      return json(
        { success: false, error: quote.message, code: quote.code },
        { status: 409 }
      );
    }

    const hold = await createCheckoutHold({
      eventId: quote.eventId,
      buyerId,
      selectedTickets: quote.selected,
      amount: quote.chargeCents / 100,
      paymentMethod,
    });
    if (!hold.ok) {
      return json(
        { success: false, error: hold.message, code: hold.code },
        { status: 409 }
      );
    }
    return json({ success: true, holdId: hold.holdId, reused: false });
  } catch (error) {
    return json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Could not store the quote",
      },
      { status: 500 }
    );
  }
}
