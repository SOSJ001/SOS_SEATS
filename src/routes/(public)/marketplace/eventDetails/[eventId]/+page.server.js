import { error } from "@sveltejs/kit";
import { getEventById, loadPublicEvents, supabase } from "$lib/supabase";
import {
  getMaxPerOrder,
  canBuyEvent,
  isEventOpenForMarketplace,
  canShareMarketplaceEvent,
} from "$lib/server/events";
import { DEFAULT_CATEGORY } from "$lib/eventCategories";
import { getActiveHoldCounts } from "$lib/server/payments";
import { PLATFORM_SHARE, shareBlurb } from "$lib/share/meta.js";

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals }) {
  const eventId = params.eventId;
  if (!eventId) {
    throw error(404, "Event not found");
  }

  const eventData = await getEventById(eventId);
  if (!eventData) {
    throw error(404, "Event not found");
  }
  if (!isEventOpenForMarketplace(eventData)) {
    throw error(404, "Event not found");
  }
  eventData.ticket_types = (eventData.ticket_types || []).filter(
    (/** @type {any} */ ticket) => ticket.is_active !== false
  );

  const isFreeEvent =
    eventData.is_free_event ||
    (Array.isArray(eventData.ticket_types) &&
      eventData.ticket_types.length > 0 &&
      eventData.ticket_types.every((ticket) => {
        const price =
          typeof ticket.price === "string"
            ? parseFloat(ticket.price)
            : ticket.price;
        return price === 0 || price === null || price === undefined;
      }));

  const image = eventData.images?.[0]?.file_path || null;
  const held = await getActiveHoldCounts(
    eventId,
    locals.userId || locals.guestCheckoutId
  );

  const ticketTypes = (eventData.ticket_types || []).map((ticket) => ({
    id: ticket.id,
    name: ticket.name,
    price:
      typeof ticket.price === "string"
        ? parseFloat(ticket.price)
        : Number(ticket.price) || 0,
    description: ticket.description || "",
    features: ticket.benefits || [],
    available_quantity: Math.max(
      0,
      (ticket.quantity || 0) - (ticket.sold_quantity || 0) - (held[ticket.id] || 0)
    ),
  }));

  const event = {
    id: eventData.id,
    name: eventData.name,
    date: eventData.date
      ? new Date(eventData.date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "",
    dateRaw: eventData.date,
    venue: eventData.location || "",
    location: eventData.location || "",
    image,
    description: eventData.description || "",
    time: eventData.time || "",
    organizer: eventData.organizer || "",
    category: eventData.category || DEFAULT_CATEGORY,
    total_capacity: eventData.total_capacity,
    ticket_types: ticketTypes,
    venue_sections: eventData.venue_sections || [],
    seating_options: {
      ...(eventData.seating_options?.[0] || {}),
      max_seats_per_order: await getMaxPerOrder(eventId),
    },
    is_free_event: !!isFreeEvent,
    event_visibility: eventData.event_visibility || "public",
    status: eventData.status || "",
    sales_state: eventData.sales_state || "open",
    end_time: eventData.end_time || "",
    canBuy: canBuyEvent(eventData),
  };

  const placeLine = [event.date, event.venue].filter(Boolean).join(" at ");
  const share = canShareMarketplaceEvent(eventData)
    ? {
        title: event.name || PLATFORM_SHARE.title,
        description: shareBlurb(
          event.description,
          placeLine || "Buy tickets on SOS SEATS."
        ),
        image: coverUrl(event.image),
      }
    : {
        title: PLATFORM_SHARE.title,
        description: PLATFORM_SHARE.description,
        image: null,
      };

  const allPublic = (await loadPublicEvents()) || [];
  const relatedEvents = allPublic
    .filter((e) => e.id !== eventId)
    .slice(0, 3)
    .map((e) => ({
      id: e.id,
      name: e.name,
      date: e.date,
      time: e.time,
      image: e.image,
      price: e.price,
      is_free_event: e.price === "Free" || e.is_free_event,
    }));

  return { event, ticketTypes, relatedEvents, share };
}

/** @param {string | null | undefined} filePath */
function coverUrl(filePath) {
  if (!filePath) return null;
  if (String(filePath).startsWith("http")) return filePath;
  const { data } = supabase.storage.from("event_images").getPublicUrl(filePath);
  return data?.publicUrl || null;
}
