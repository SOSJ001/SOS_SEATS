import { getServerSupabase } from "$lib/server/db";
import {
  getOrganiserNleBalance,
  isPrivateIssuedGuest,
} from "$lib/server/payments";
import { fail } from "@sveltejs/kit";
import {
  assertEventOwnedByUser,
  getMaxPerOrder,
  ticketCapacity,
  updateEventSettings,
} from "$lib/server/events";
import { normalizeHubTab } from "$lib/eventHubTabs";

const supabase = getServerSupabase();

export const actions = {
  saveSettings: async ({ request, locals, url }) => {
    if (!locals.userId) {
      return fail(401, { error: "Unauthorized" });
    }
    const eventId = url.searchParams.get("id");
    if (!eventId) {
      return fail(400, { error: "Event ID is required" });
    }

    const fd = await request.formData();
    const str = (/** @type {string} */ key) => String(fd.get(key) ?? "");
    const values = {
      category: str("category"),
      tags: fd.getAll("tags").map(String),
      website: str("website"),
      social_media: {
        facebook: str("facebook"),
        twitter: str("twitter"),
        instagram: str("instagram"),
      },
      contact_email: str("contact_email"),
      maxPerOrder: str("maxPerOrder"),
    };

    if (!(await assertEventOwnedByUser(eventId, locals.userId))) {
      return fail(403, { error: "Event not found or unauthorized", values });
    }

    const result = await updateEventSettings(eventId, locals.userId, values);
    if (!result.success) {
      return fail(result.validation ? 400 : 500, { error: result.error, values });
    }
    return { success: true };
  },
};

export async function load({ url, locals }) {
  const eventId = url.searchParams.get("id");
  const tab = normalizeHubTab(url.searchParams.get("tab"));

  if (!eventId) {
    return {
      status: 400,
      error: "Event ID is required",
      tab,
      walletBalance: 0,
    };
  }

  try {
    const user_Id = locals.userId;

    if (!user_Id) {
      return {
        status: 401,
        error: "Unauthorized",
        tab,
        walletBalance: 0,
      };
    }

    const { data: event, error: eventError } = await supabase
      .from("events")
      .select(
        `
        *,
        ticket_types (*),
        guests (
          *,
          ticket_types (
            id,
            name
          )
        )
      `
      )
      .eq("id", eventId)
      .eq("user_id", user_Id)
      .single();

    if (eventError || !event) {
      return {
        status: 404,
        error: "Event not found",
        tab,
        walletBalance: 0,
      };
    }

    let eventWithImage = event;
    if (event.image_id) {
      try {
        const { data: imageData, error: imageError } = await supabase
          .from("images")
          .select("*")
          .eq("id", event.image_id)
          .single();

        if (!imageError && imageData) {
          eventWithImage = { ...event, image: imageData };
        }
      } catch {
        /* ignore */
      }
    }

    const { data: stats, error: statsError } = await supabase.rpc(
      "get_event_statistics",
      { p_event_id: eventId }
    );

    let eventStats = {
      totalTicketsSold: 0,
      totalRevenue: 0,
      attendeesCheckedIn: 0,
      remainingTickets: 0,
    };

    if (!statsError && stats && stats.length > 0) {
      const statistics = stats[0];
      eventStats = {
        totalTicketsSold: statistics.total_tickets_sold || 0,
        totalRevenue: statistics.total_revenue || 0,
        attendeesCheckedIn: statistics.checked_in_guests || 0,
        remainingTickets: 0,
      };
    }

    let solanaRevenue = 0;
    let mobileMoneyRevenue = 0;
    let paidOrderCount = 0;
    /** @type {Map<string, { method: string, amount: number, orders: number }>} */
    const paymentBuckets = new Map();
    const { data: paidOrders } = await supabase
      .from("orders")
      .select("total_amount, payment_method")
      .eq("event_id", eventId)
      .in("payment_status", ["paid", "completed"]);

    (paidOrders || []).forEach((order) => {
      paidOrderCount += 1;
      const amount =
        typeof order.total_amount === "string"
          ? parseFloat(order.total_amount)
          : order.total_amount || 0;
      if (!isFinite(amount)) return;
      if (order.payment_method === "solana") {
        solanaRevenue += amount;
      } else if (
        order.payment_method === "orange_money" ||
        order.payment_method === "afrimoney"
      ) {
        mobileMoneyRevenue += amount;
      }
      const method = String(order.payment_method || "other");
      const bucket = paymentBuckets.get(method) || {
        method,
        amount: 0,
        orders: 0,
      };
      bucket.amount += amount;
      bucket.orders += 1;
      paymentBuckets.set(method, bucket);
    });
    const paymentMix = Array.from(paymentBuckets.values());

    const { data: ticketTypeStats } = await supabase.rpc(
      "get_ticket_type_statistics",
      { p_event_id: eventId }
    );

    const totalCapacity = ticketCapacity(eventWithImage.ticket_types);

    eventStats.remainingTickets = totalCapacity - eventStats.totalTicketsSold;

    const walletAddress =
      locals.linkedWalletAddress || locals.walletAddress || null;
    let walletBalance = 0;
    try {
      walletBalance = await getOrganiserNleBalance(user_Id, walletAddress);
    } catch {
      walletBalance = 0;
    }

    let imageUrl = null;
    const rawImagePath =
      eventWithImage.image?.file_path ||
      eventWithImage.image?.url ||
      null;
    if (rawImagePath) {
      if (String(rawImagePath).startsWith("http")) {
        imageUrl = rawImagePath;
      } else {
        const { data: urlData } = supabase.storage
          .from("event_images")
          .getPublicUrl(rawImagePath);
        imageUrl = urlData?.publicUrl || rawImagePath;
      }
    }

    const formattedEvent = {
      id: eventWithImage.id,
      title: eventWithImage.name,
      date: formatEventDate(eventWithImage.date, eventWithImage.time),
      rawDate: eventWithImage.date,
      time: eventWithImage.time,
      end_time: eventWithImage.end_time,
      payout_end_at: eventWithImage.payout_end_at,
      location: eventWithImage.location,
      description: eventWithImage.description,
      image: imageUrl,
      status: eventWithImage.status,
      sales_state: eventWithImage.sales_state || "open",
      event_visibility: eventWithImage.event_visibility || "public",
      ticketDesignConfig: eventWithImage.ticket_design_config || null,
      ticketsSold: eventStats.totalTicketsSold,
      totalCapacity: totalCapacity,
      totalRevenue: eventStats.totalRevenue,
      solanaRevenue,
      mobileMoneyRevenue,
      paidOrderCount,
      paymentMix,
      attendeesCheckedIn: eventStats.attendeesCheckedIn,
      remainingTickets: eventStats.remainingTickets,
      ticketTypes:
        ticketTypeStats?.map((ticket) => ({
          id: ticket.ticket_type_id,
          name: ticket.ticket_name,
          price: ticket.ticket_price,
          sold: ticket.sold_quantity || 0,
          remaining: ticket.remaining_quantity || 0,
          quantity: ticket.total_quantity || 0,
        })) ||
        eventWithImage.ticket_types?.map((ticket) => ({
          id: ticket.id,
          name: ticket.name,
          price: ticket.price,
          sold: ticket.sold_quantity || 0,
          remaining: (ticket.quantity || 0) - (ticket.sold_quantity || 0),
          quantity: ticket.quantity || 0,
        })) ||
        [],
      guests:
        eventWithImage.guests?.map((guest) => {
          let ticketTypeName = "Standard";
          if (guest.ticket_types?.name) {
            ticketTypeName = guest.ticket_types.name;
          } else if (guest.ticket_type_id && eventWithImage.ticket_types) {
            const ticketType = eventWithImage.ticket_types.find(
              (tt) => tt.id === guest.ticket_type_id
            );
            if (ticketType?.name) ticketTypeName = ticketType.name;
          }

          // Organizer QR is private-issue only; buyers' tokens never reach the organizer
          const isPrivate = isPrivateIssuedGuest({
            status: guest.status,
            ticketType: ticketTypeName,
            special_requirements: guest.special_requirements,
          });

          return {
            id: guest.id,
            name:
              guest.first_name && guest.last_name
                ? `${guest.first_name} ${guest.last_name}`
                : guest.first_name || guest.last_name || "Guest",
            email: guest.email || "",
            phone: guest.phone || "",
            ticketType: ticketTypeName,
            ticketNumber: guest.ticket_number || "",
            qrToken: isPrivate && guest.qr_token ? guest.qr_token : null,
            status: guest.status,
            specialRequirements: guest.special_requirements || null,
            createdAt: guest.created_at || null,
            sharedAt: guest.shared_at || null,
            sharedVia: guest.shared_via || null,
            shareCount: guest.share_count || 0,
          };
        }) || [],
    };

    // Newest guests first for list defaults
    formattedEvent.guests.sort((a, b) => {
      const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return db - da;
    });

    const social = eventWithImage.social_media || {};
    const settings = {
      category: eventWithImage.category || "",
      tags: Array.isArray(eventWithImage.tags) ? eventWithImage.tags : [],
      website: eventWithImage.website || "",
      social_media: {
        facebook: social.facebook || "",
        twitter: social.twitter || "",
        instagram: social.instagram || "",
      },
      contact_email: eventWithImage.contact_email || "",
      maxPerOrder: await getMaxPerOrder(eventId),
    };

    return {
      event: formattedEvent,
      settings,
      tab: normalizeHubTab(url.searchParams.get("tab"), formattedEvent),
      walletBalance,
    };
  } catch {
    return {
      status: 500,
      error: "Internal server error",
      tab,
      walletBalance: 0,
    };
  }
}

function formatEventDate(date, time) {
  if (!date) return "Date not set";
  const eventDate = new Date(date);
  const formattedDate = eventDate.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  return time ? `${formattedDate} at ${time}` : formattedDate;
}
