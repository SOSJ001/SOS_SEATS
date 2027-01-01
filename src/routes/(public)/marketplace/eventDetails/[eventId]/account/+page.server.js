import { error, redirect } from "@sveltejs/kit";
import { getEventById } from "$lib/supabase";
import { findPendingHold } from "$lib/server/payments";
import { ensureGuestCheckoutId } from "$lib/server/auth/guestCheckout";
import {
  canBuyEvent,
  isEventOpenForMarketplace,
} from "$lib/server/events/onSale";

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals, url, cookies }) {
  const eventId = params.eventId;
  if (!eventId) {
    throw error(404, "Event not found");
  }

  const intent = url.searchParams.get("intent") === "claim" ? "claim" : "checkout";
  const target = `/marketplace/eventDetails/${eventId}/${intent}`;

  if (locals.userId) {
    throw redirect(302, target);
  }

  const eventData = await getEventById(eventId);
  if (!eventData) {
    throw error(404, "Event not found");
  }

  const guestId = ensureGuestCheckoutId(cookies);
  const pendingHold =
    intent === "checkout"
      ? await findPendingHold({ eventId, buyerId: guestId })
      : null;
  if (!pendingHold && !isEventOpenForMarketplace(eventData)) {
    throw error(404, "Event not found");
  }
  if (!pendingHold && intent === "checkout" && !canBuyEvent(eventData)) {
    throw redirect(302, `/marketplace/eventDetails/${eventId}`);
  }
  if (!pendingHold && intent === "claim" && !canBuyEvent(eventData)) {
    throw error(404, "Event not found");
  }

  const image = eventData.images?.[0]?.file_path || null;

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
    intent,
    target,
  };
}
