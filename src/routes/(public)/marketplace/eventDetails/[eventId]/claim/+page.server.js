import { error, redirect } from "@sveltejs/kit";
import { getEventById } from "$lib/supabase";
import { canBuyEvent, isEventOpenForMarketplace } from "$lib/server/events/onSale";

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals }) {
  const eventId = params.eventId;
  if (!eventId) {
    throw error(404, "Event not found");
  }

  // FR-17 (Option A): any authenticated session may claim free tickets
  if (!locals.userId) {
    throw redirect(302, `/marketplace/eventDetails/${eventId}/account?intent=claim`);
  }

  const eventData = await getEventById(eventId);
  if (!eventData) {
    throw error(404, "Event not found");
  }
  if (!isEventOpenForMarketplace(eventData) || !canBuyEvent(eventData)) {
    throw error(404, "Event not found");
  }
  eventData.ticket_types = (eventData.ticket_types || []).filter(
    (/** @type {any} */ ticket) => ticket.is_active !== false
  );

  const image = eventData.images?.[0]?.file_path || null;

  const ticketTypes = (eventData.ticket_types || []).map((ticket) => ({
    id: ticket.id,
    name: ticket.name,
    price:
      typeof ticket.price === "string"
        ? parseFloat(ticket.price)
        : Number(ticket.price) || 0,
    available_quantity: Math.max(
      0,
      (ticket.quantity || 0) - (ticket.sold_quantity || 0)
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
    userId: locals.userId,
    userName: locals.userName ?? null,
    walletAddress: locals.walletAddress ?? null,
  };
}
