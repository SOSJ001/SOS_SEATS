import { error, redirect } from "@sveltejs/kit";
import { getEventById } from "$lib/supabase";
import { findPendingHold, getActiveHoldCounts } from "$lib/server/payments";
import { ensureGuestCheckoutId } from "$lib/server/auth/guestCheckout";
import {
  canBuyEvent,
  isEventOpenForMarketplace,
} from "$lib/server/events/onSale";

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals, cookies }) {
  const eventId = params.eventId;
  if (!eventId) {
    throw error(404, "Event not found");
  }

  const guest = !locals.userId;
  const buyerId = locals.userId || ensureGuestCheckoutId(cookies);

  const eventData = await getEventById(eventId);
  if (!eventData) {
    throw error(404, "Event not found");
  }

  const pendingHold = await findPendingHold({ eventId, buyerId });
  const inProgress = Boolean(pendingHold);
  if (!inProgress && !isEventOpenForMarketplace(eventData)) {
    throw error(404, "Event not found");
  }
  if (!inProgress && !canBuyEvent(eventData)) {
    throw redirect(302, `/marketplace/eventDetails/${eventId}`);
  }
  eventData.ticket_types = (eventData.ticket_types || []).filter(
    (/** @type {any} */ ticket) => ticket.is_active !== false
  );

  const image = eventData.images?.[0]?.file_path || null;
  const held = await getActiveHoldCounts(eventId, buyerId);

  const ticketTypes = (eventData.ticket_types || []).map((ticket) => ({
    id: ticket.id,
    name: ticket.name,
    price:
      typeof ticket.price === "string"
        ? parseFloat(ticket.price)
        : Number(ticket.price) || 0,
    available_quantity: Math.max(
      0,
      (ticket.quantity || 0) - (ticket.sold_quantity || 0) - (held[ticket.id] || 0)
    ),
  }));

  const event = {
    id: eventData.id,
    name: eventData.name,
    dateRaw: eventData.date,
    time: eventData.time || "",
    venue: eventData.location || "",
    location: eventData.location || "",
    image,
  };

  return {
    event,
    ticketTypes,
    userName: locals.userName ?? null,
    guest,
    pendingHold: pendingHold
      ? {
          selectedTickets: pendingHold.selected_tickets,
          paymentMethod: pendingHold.payment_method,
          paymentCodeId: pendingHold.payment_code_id,
        }
      : null,
  };
}
