import { error, redirect } from "@sveltejs/kit";
import { getEventById } from "$lib/supabase";
import { getServerSupabase } from "$lib/server/db";
import { getOrderById } from "$lib/server/wallet";
import {
  loadOrderItemsForOrder,
  loadSuccessDownloadTickets,
  resolveOwnedQrToken,
  resolveOrderQrToken,
} from "$lib/server/tickets";
import { readGuestCheckoutId } from "$lib/server/auth/guestCheckout";

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, locals, cookies, url }) {
  const guestId = readGuestCheckoutId(cookies);
  if (!locals.userId && !guestId) {
    const next = encodeURIComponent(url.pathname + url.search);
    throw redirect(302, `/sign-in?next=${next}`);
  }

  const eventId = params.eventId;
  const orderId = url.searchParams.get("orderId");
  if (!eventId) throw error(404, "Event not found");
  if (!orderId) throw error(400, "Order ID is required");

  const eventData = await getEventById(eventId);
  if (!eventData) throw error(404, "Event not found");

  const { data: order, error: orderError } = await getOrderById(orderId);
  if (orderError || !order) throw error(404, "Order not found");
  if (order.event_id !== eventId) throw error(404, "Order not found");

  const viewerId = locals.userId || guestId;
  if (!locals.userId) {
    if (!order.buyer_id || order.buyer_id !== guestId) {
      throw error(404, "Order not found");
    }
  } else if (order.buyer_id && order.buyer_id !== locals.userId) {
    throw error(403, "Not allowed to view this order");
  }

  const { data: orderItems } = await loadOrderItemsForOrder(orderId);
  const items = orderItems || [];

  const typeIds = [
    ...new Set(items.map((item) => item.ticket_type_id).filter(Boolean)),
  ];
  /** @type {Record<string, string>} */
  const typeNameById = {};
  if (typeIds.length > 0) {
    const db = getServerSupabase();
    const { data: types } = await db
      .from("ticket_types")
      .select("id, name")
      .in("id", typeIds);
    for (const t of types || []) {
      typeNameById[t.id] = t.name;
    }
  }

  const ticketCount =
    items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0) || 1;

  const ticketTypeNames = [
    ...new Set(
      items
        .map(
          (item) =>
            item.ticket_type_name || typeNameById[item.ticket_type_id] || null
        )
        .filter(Boolean)
    ),
  ];
  const ticketTypes =
    ticketTypeNames.length > 0
      ? ticketTypeNames.map((name) => ({ name }))
      : eventData.ticket_types?.slice(0, 1).map((t) => ({ name: t.name })) ||
        [{ name: "Ticket" }];

  const image = eventData.images?.[0]?.file_path || null;

  // total_amount is the ticket price only (organiser wallet maths). The hold
  // has the exact charge incl. booking fee; older orders have no hold.
  const ticketPrice = Number(order.total_amount) || 0;
  const { data: hold } = await getServerSupabase()
    .from("checkout_holds")
    .select("amount")
    .eq("order_id", order.id)
    .limit(1)
    .maybeSingle();
  const isFree = order.payment_method === "free" || ticketPrice === 0;
  const amount = hold ? Number(hold.amount) || 0 : ticketPrice;
  const amountTitle = hold || isFree ? "Amount Paid" : "Ticket price";

  let qrPayload = await resolveOwnedQrToken(items, viewerId);
  if (!qrPayload && !locals.userId) {
    qrPayload = await resolveOrderQrToken(items);
  }

  const tickets = await loadSuccessDownloadTickets(items, {
    userId: locals.userId,
    guestCheckout: !locals.userId,
    typeNameById,
  });
  if (!qrPayload && tickets[0]?.qrPayload) {
    qrPayload = tickets[0].qrPayload;
  }

  return {
    guest: !locals.userId,
    event: {
      id: eventData.id,
      name: eventData.name,
      dateRaw: eventData.date,
      time: eventData.time || "",
      venue: eventData.location || "",
      location: eventData.location || "",
      image,
      ticketDesignConfig: eventData.ticket_design_config || null,
    },
    order: {
      id: order.id,
      orderNumber: order.order_number || order.id,
      amount,
      amountTitle,
      paymentMethod: paymentMethodLabel(order.payment_method),
      timestamp: formatTimestamp(
        order.created_at ? new Date(order.created_at) : new Date()
      ),
      ticketCount,
      ticketTypes,
      qrPayload,
      tickets,
    },
  };
}

function paymentMethodLabel(method) {
  if (method === "orange_money") return "Orange Money";
  if (method === "afrimoney") return "Afrimoney";
  if (method === "free") return "Free";
  return method || "Mobile Money";
}

function formatTimestamp(d) {
  if (Number.isNaN(d.getTime())) return "";
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sept",
    "Oct",
    "Nov",
    "Dec",
  ];
  const datePart = `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${datePart} · ${hh}:${mm}`;
}
