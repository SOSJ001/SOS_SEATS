/**
 * Rebuild server domain: tickets (roadmap 3.2).
 * Kit-privileged orders/order_items/guests writes via getServerSupabase.
 * Do not import from client components.
 */
import { getServerSupabase } from "$lib/server/db";
import { expireStalePayments } from "$lib/server/payments/checkoutHolds";
import { isEventOver } from "$lib/eventEnd";
import { env } from "$env/dynamic/public";

const ANONYMOUS_KEY = env.PUBLIC_SUPABASE_ANON_KEY || "anonymous";

async function resolveBuyer(userData: Record<string, any>) {
  const db = getServerSupabase();
  if (userData?.wallet_address) {
    const { data: web3User } = await db
      .from("web3_users")
      .select("id, wallet_address, username, display_name")
      .eq("wallet_address", userData.wallet_address)
      .maybeSingle();
    if (web3User) return { success: true as const, user: web3User };
  }
  if (userData?.id) {
    const { data: user } = await db
      .from("web3_users")
      .select("id, wallet_address, username, display_name")
      .eq("id", userData.id)
      .maybeSingle();
    if (user) return { success: true as const, user };
  }
  return {
    success: false as const,
    fallbackData: userData,
  };
}

export async function claimTickets(
  eventId: string,
  selectedTickets: Record<string, number>,
  userData: Record<string, any>,
  paymentInfo: Record<string, any> | null = null
): Promise<
  | {
      success: true;
      orderId: string;
      orderNumber: string;
      ticketsClaimed: number;
      message: string;
    }
  | { success: false; error: string }
> {
  try {
    const db = getServerSupabase();
    const orderNumber = `${
      paymentInfo ? "PAID" : "FREE"
    }-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    let totalAmount = 0;
    const ticketTypeDetails: any[] = [];

    for (const [selectedTicketTypeId, quantity] of Object.entries(
      selectedTickets
    )) {
      if (quantity > 0) {
        const ticketTypeIdToUse = String(selectedTicketTypeId);
        const { data: ticketType, error: ticketError } = await db
          .from("ticket_types")
          .select("*")
          .eq("id", ticketTypeIdToUse)
          .eq("event_id", eventId)
          .maybeSingle();

        if (ticketError || !ticketType) {
          return {
            success: false,
            error: "Ticket type not found for this event",
          };
        }

        const ticketPrice =
          typeof ticketType.price === "string"
            ? parseFloat(ticketType.price)
            : ticketType.price;

        totalAmount += ticketPrice * quantity;
        ticketTypeDetails.push({
          id: ticketType.id,
          name: ticketType.name,
          price: ticketPrice,
          quantity,
        });
      }
    }

    const orderData: Record<string, any> = {
      event_id: eventId,
      buyer_id: userData.id || null,
      buyer_wallet_address: userData.wallet_address || null,
      buyer_email: userData.email || null,
      buyer_name:
        userData.username ||
        userData.userName ||
        userData.display_name ||
        userData.name ||
        "Guest",
      order_number: orderNumber,
      total_amount: totalAmount,
      currency: paymentInfo ? paymentInfo.currency || "USDC" : "NLe",
      payment_method: paymentInfo ? paymentInfo.paymentMethod : "free",
      payment_status: "completed",
      transaction_hash: paymentInfo ? paymentInfo.transactionSignature : null,
      order_status: "confirmed",
    };

    const authResult = await resolveBuyer(userData);
    if (authResult.success) {
      orderData.buyer_id = authResult.user.id;
      orderData.buyer_wallet_address = authResult.user.wallet_address;
      orderData.buyer_name =
        authResult.user.username ||
        authResult.user.display_name ||
        userData.username ||
        userData.userName ||
        "Guest";
    } else {
      const fallbackData = authResult.fallbackData || userData;
      orderData.buyer_wallet_address = fallbackData.wallet_address;
      orderData.buyer_name =
        fallbackData.username ||
        fallbackData.userName ||
        fallbackData.display_name ||
        fallbackData.name ||
        "Guest";
    }

    if (paymentInfo?.buyerWallet) {
      orderData.buyer_wallet_address = paymentInfo.buyerWallet;
    }

    let orderId: string | null = null;
    let totalTicketsClaimed = 0;

    if (paymentInfo) {
      const { data: paidResult, error: paidError } = await db.rpc(
        "create_paid_ticket_order_with_items",
        {
          p_event_id: eventId,
          p_buyer_wallet_address:
            orderData.buyer_wallet_address || ANONYMOUS_KEY,
          p_buyer_name: orderData.buyer_name,
          p_order_number: orderNumber,
          p_ticket_details: ticketTypeDetails,
          p_total_amount: totalAmount,
          p_currency: paymentInfo.currency || "USDC",
          p_transaction_hash: paymentInfo.transactionSignature,
          p_payment_method: paymentInfo.paymentMethod || "solana",
        }
      );

      if (
        paidError ||
        !paidResult ||
        paidResult.length === 0 ||
        !paidResult[0].success
      ) {
        const errorMessage =
          paidResult?.[0]?.error_message ||
          paidError?.message ||
          "Failed to create paid ticket order";
        if (
          errorMessage.includes("Not enough tickets available") ||
          errorMessage.includes("Insufficient tickets available")
        ) {
          return {
            success: false,
            error:
              "Sorry, some tickets are no longer available. Please refresh the page and try again.",
          };
        }
        return { success: false, error: errorMessage };
      }
      orderId = paidResult[0].order_id;
      totalTicketsClaimed = paidResult[0].tickets_claimed;
    } else {
      const { data: freeResult, error: freeError } = await db.rpc(
        "create_free_ticket_order_with_items",
        {
          p_event_id: eventId,
          p_buyer_wallet_address:
            orderData.buyer_wallet_address || ANONYMOUS_KEY,
          p_buyer_name: orderData.buyer_name,
          p_order_number: orderNumber,
          p_ticket_details: ticketTypeDetails,
        }
      );

      if (
        freeError ||
        !freeResult ||
        freeResult.length === 0 ||
        !freeResult[0].success
      ) {
        const errorMessage =
          freeResult?.[0]?.error_message ||
          freeError?.message ||
          "Failed to create free ticket order";
        if (errorMessage.includes("Not enough tickets available")) {
          return {
            success: false,
            error:
              "Sorry, some tickets are no longer available. Please refresh the page and try again.",
          };
        }
        return { success: false, error: errorMessage };
      }
      orderId = freeResult[0].order_id;
      totalTicketsClaimed = freeResult[0].tickets_claimed;

      // Mirror paid attachBuyerId: write session id, not resolveBuyer web3 id
      const sessionBuyerId = userData?.id ? String(userData.id) : "";
      if (orderId && sessionBuyerId) {
        await db
          .from("orders")
          .update({
            buyer_id: sessionBuyerId,
            ...(orderData.buyer_email
              ? { buyer_email: orderData.buyer_email }
              : {}),
          })
          .eq("id", orderId);
      }
    }

    if (orderId && totalTicketsClaimed > 0) {
      return {
        success: true,
        orderId,
        orderNumber,
        ticketsClaimed: totalTicketsClaimed,
        message: `Successfully claimed ${totalTicketsClaimed} ticket(s)`,
      };
    }

    return { success: false, error: "Failed to create order" };
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || "Failed to claim tickets",
    };
  }
}

export async function findOrderByTransactionHash(
  transactionId: string,
  eventId: string,
  paymentMethod: string
): Promise<{ id: string; order_number: string } | null> {
  const db = getServerSupabase();
  const { data } = await db
    .from("orders")
    .select("id, order_number")
    .eq("transaction_hash", transactionId)
    .eq("event_id", eventId)
    .eq("payment_method", paymentMethod)
    .order("created_at", { ascending: true })
    .limit(1);
  return data?.[0] ?? null;
}

export async function loadOrderItemsForOrder(orderId: string) {
  const db = getServerSupabase();
  return db.from("order_items").select("*").eq("order_id", orderId);
}

/**
 * Success-page QR (FR-19, 6.2b): the secret qr_token of the first ticket in the order
 * the viewer currently holds, else "" (the preview then draws its decorative placeholder).
 */
export async function resolveOwnedQrToken(
  items: Array<{ owner_user_id?: string | null; guest_id?: string | null }> | null | undefined,
  userId: string | null | undefined
): Promise<string> {
  if (!userId) return "";
  const owned = (items || []).find(
    (item) => item.owner_user_id === userId && item.guest_id
  );
  if (!owned?.guest_id) return "";
  const db = getServerSupabase();
  const { data: guest } = await db
    .from("guests")
    .select("qr_token")
    .eq("id", owned.guest_id)
    .maybeSingle();
  return guest?.qr_token ? String(guest.qr_token) : "";
}

/**
 * QR token for an order whose ownership was already checked.
 * Guest tickets may not have a signed-in owner_user_id.
 */
export async function resolveOrderQrToken(
  items: Array<{ guest_id?: string | null }> | null | undefined
): Promise<string> {
  const owned = (items || []).find((item) => item.guest_id);
  if (!owned?.guest_id) return "";
  const db = getServerSupabase();
  const { data: guest } = await db
    .from("guests")
    .select("qr_token")
    .eq("id", owned.guest_id)
    .maybeSingle();
  return guest?.qr_token ? String(guest.qr_token) : "";
}

export type SuccessDownloadTicket = {
  ticketNumber: string;
  qrPayload: string;
  ticketTypeName: string;
};

/**
 * Tickets a success-page viewer may download. Ownership is already checked
 * on the order. Signed-in viewers get tickets they currently hold; guest
 * checkout viewers get every ticket on that order.
 */
export async function loadSuccessDownloadTickets(
  items:
    | Array<{
        guest_id?: string | null;
        owner_user_id?: string | null;
        ticket_type_id?: string | null;
        ticket_type_name?: string | null;
      }>
    | null
    | undefined,
  options: {
    userId?: string | null;
    guestCheckout?: boolean;
    typeNameById?: Record<string, string>;
  } = {}
): Promise<SuccessDownloadTicket[]> {
  const typeNameById = options.typeNameById || {};
  const list = items || [];
  const owned = options.guestCheckout
    ? list.filter((item) => item.guest_id)
    : list.filter(
        (item) =>
          item.guest_id &&
          (!options.userId || item.owner_user_id === options.userId)
      );
  const ownersUnset =
    !options.guestCheckout &&
    owned.length === 0 &&
    list.every((item) => !item.owner_user_id);
  const eligible = ownersUnset
    ? list.filter((item) => item.guest_id)
    : owned;
  const guestIds = [
    ...new Set(eligible.map((item) => item.guest_id).filter(Boolean)),
  ] as string[];
  if (guestIds.length === 0) return [];

  const db = getServerSupabase();
  const { data: guests } = await db
    .from("guests")
    .select("id, ticket_number, qr_token")
    .in("id", guestIds);
  const byId = new Map(
    (guests || []).map((guest) => [String(guest.id), guest])
  );

  return eligible
    .map((item) => {
      const guest = byId.get(String(item.guest_id));
      const qrPayload = guest?.qr_token ? String(guest.qr_token) : "";
      if (!qrPayload) return null;
      return {
        ticketNumber: guest?.ticket_number ? String(guest.ticket_number) : "",
        qrPayload,
        ticketTypeName:
          item.ticket_type_name ||
          (item.ticket_type_id ? typeNameById[item.ticket_type_id] : "") ||
          "Ticket",
      };
    })
    .filter((ticket): ticket is SuccessDownloadTicket => Boolean(ticket));
}

export type MyTicketStatus =
  | "VALID"
  | "CHECKED IN"
  | "ATTENDED"
  | "EXPIRED";

export type MyTicketRow = {
  id: string;
  orderId: string;
  status: MyTicketStatus;
  bucket: "upcoming" | "past";
  eventId: string;
  eventName: string;
  eventDate: string | null;
  eventTime: string;
  eventLocation: string;
  eventImage: string | null;
  ticketDesignConfig: Record<string, any> | null;
  ticketTypeName: string;
  price: number;
  priceLabel: string;
  isFree: boolean;
  /** Secret guests.qr_token (6.2b); only for the holder. Scanner switches to it in 7.1. */
  qrPayload: string;
  guestId: string | null;
  guestName: string;
  ticketNumber: string | null;
  checkInTime: string | null;
  dateLabel: string;
  timeLabel: string;
  metaLine: string;
  rowMetaLine: string;
  countdownLabel: string | null;
  eventStartMs: number;
};

export type MyTicketsPayload = {
  userName: string;
  upcoming: MyTicketRow[];
  past: MyTicketRow[];
  highlight: MyTicketRow | null;
  pastHighlight: MyTicketRow | null;
  stats: { upcoming: number; past: number; transfer: number };
};

export function resolveImageUrl(
  db: ReturnType<typeof getServerSupabase>,
  filePath: string | null | undefined
): string | null {
  if (!filePath) return null;
  if (filePath.startsWith("http")) return filePath;
  const { data: urlData } = db.storage
    .from("event_images")
    .getPublicUrl(filePath);
  return urlData?.publicUrl || null;
}

function parseEventStartMs(
  dateRaw: string | null | undefined,
  timeRaw: string | null | undefined
): number {
  if (!dateRaw) return Number.POSITIVE_INFINITY;
  const d = new Date(dateRaw);
  if (Number.isNaN(d.getTime())) return Number.POSITIVE_INFINITY;
  if (timeRaw) {
    const parts = String(timeRaw).split(":");
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (Number.isFinite(h)) {
      d.setHours(h, Number.isFinite(m) ? m : 0, 0, 0);
    }
  }
  return d.getTime();
}

function isEventEnded(eventStartMs: number): boolean {
  if (!Number.isFinite(eventStartMs)) return false;
  return eventStartMs < Date.now();
}

function formatCountdown(eventStartMs: number): string | null {
  const ms = eventStartMs - Date.now();
  if (!Number.isFinite(eventStartMs) || ms <= 0) return null;
  const days = Math.ceil(ms / 86_400_000);
  if (days <= 0) {
    const hours = Math.max(1, Math.ceil(ms / 3_600_000));
    return hours === 1 ? "IN 1 HOUR" : `IN ${hours} HOURS`;
  }
  if (days === 1) return "IN 1 DAY";
  return `IN ${days} DAYS`;
}

export function formatDateLong(dateRaw: string | null | undefined): string {
  if (!dateRaw) return "";
  const d = new Date(dateRaw);
  if (Number.isNaN(d.getTime())) return String(dateRaw);
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateShort(dateRaw: string | null | undefined): string {
  if (!dateRaw) return "";
  const d = new Date(dateRaw);
  if (Number.isNaN(d.getTime())) return String(dateRaw);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatTimeLabel(timeRaw: string | null | undefined): string {
  if (!timeRaw) return "";
  const raw = String(timeRaw).trim();
  if (/^\d{1,2}:\d{2}/.test(raw)) return raw.slice(0, 5);
  return raw;
}

function formatPriceLabel(typeName: string, price: number, isFree: boolean): string {
  if (isFree || price <= 0) return `${typeName} · Free`;
  const n = Number.isInteger(price) ? String(price) : price.toFixed(2);
  return `${typeName} · NLe ${n}`;
}

/** Tier uppercased, currency kept as "NLe" (CSS uppercase would print "NLE"). */
export function formatTierLabel(typeName: string, price: number, isFree: boolean): string {
  return formatPriceLabel((typeName || "Ticket").toUpperCase(), price, isFree);
}

/** Transfers sent by this user (roadmap 6.2b). */
export async function countTransfersSent(userId: string): Promise<number> {
  if (!userId) return 0;
  const db = getServerSupabase();
  const { count } = await db
    .from("ticket_transfers")
    .select("id", { count: "exact", head: true })
    .eq("from_user_id", userId);
  return count ?? 0;
}

/**
 * Cookie-authz My Tickets load (roadmap 6.1 / FR-19 to 20, re-keyed in 6.2b).
 * Filters by order_items.owner_user_id = session Auth id via Kit privileged client,
 * so transferred tickets follow the holder. qrPayload is the secret guests.qr_token:
 * only ever sent to the holder.
 * Not live auth.uid() RLS (Data Model §7 / API Spec client+RLS waits on Auth JWT cutover).
 */
export async function loadMyTicketsForBuyer(
  userId: string,
  userName = "Attendee"
): Promise<MyTicketsPayload> {
  const empty: MyTicketsPayload = {
    userName: userName || "Attendee",
    upcoming: [],
    past: [],
    highlight: null,
    pastHighlight: null,
    stats: { upcoming: 0, past: 0, transfer: 0 },
  };

  if (!userId) return empty;

  const db = getServerSupabase();
  const [itemsResult, transferCount] = await Promise.all([
    db
      .from("order_items")
      .select(
        `
        id,
        check_in_time,
        guest_id,
        quantity,
        unit_price,
        ticket_types ( name, price ),
        guests ( id, ticket_number, first_name, last_name, qr_token ),
        orders!inner (
          id,
          payment_status,
          payment_method,
          total_amount,
          events (
            id,
            name,
            date,
            time,
            end_time,
            location,
            image_id,
            ticket_design_config
          )
        )
      `
      )
      .eq("owner_user_id", userId)
      .order("created_at", { ascending: false }),
    countTransfersSent(userId),
  ]);

  empty.stats.transfer = transferCount;
  const { data: ownedItems, error } = itemsResult;
  if (error || !ownedItems?.length) return empty;

  const imageCache = new Map<string, string | null>();

  async function eventImageUrl(imageId: string | null | undefined) {
    if (!imageId) return null;
    if (imageCache.has(imageId)) return imageCache.get(imageId) ?? null;
    const { data: imageData } = await db
      .from("images")
      .select("file_path")
      .eq("id", imageId)
      .maybeSingle();
    const url = resolveImageUrl(db, imageData?.file_path);
    imageCache.set(imageId, url);
    return url;
  }

  const rows: MyTicketRow[] = [];

  for (const item of ownedItems as any[]) {
    const orderRaw = item.orders;
    const order = Array.isArray(orderRaw) ? orderRaw[0] : orderRaw;
    if (!order) continue;
    const paymentStatus = String(order.payment_status || "").toLowerCase();
    const paymentMethod = String(order.payment_method || "").toLowerCase();
    const isFreeOrder = paymentMethod === "free" || Number(order.total_amount) === 0;
    const isPaidOk =
      paymentStatus === "completed" ||
      paymentStatus === "paid" ||
      paymentStatus === "confirmed";
    // Fulfilled only: paid+free Must (5.4 / 5.6). Skip pending/failed.
    if (!isFreeOrder && !isPaidOk) continue;
    if (isFreeOrder && paymentStatus && !["completed", "paid", "confirmed", ""].includes(paymentStatus)) {
      continue;
    }

    const eventRaw = order.events;
    const event = Array.isArray(eventRaw) ? eventRaw[0] : eventRaw;
    if (!event) continue;

    const eventImage = await eventImageUrl(event.image_id);
    const eventStartMs = parseEventStartMs(event.date, event.time);
    const ended = isEventOver(event);
    const dateLabel = formatDateLong(event.date);
    const dateShort = formatDateShort(event.date);
    const timeLabel = formatTimeLabel(event.time);
    const location = event.location || "";

    const ticketTypeRaw = item.ticket_types;
    const ticketType = Array.isArray(ticketTypeRaw)
      ? ticketTypeRaw[0]
      : ticketTypeRaw;
    const guestRaw = item.guests;
    const guest = Array.isArray(guestRaw) ? guestRaw[0] : guestRaw;
    const typeName = ticketType?.name || "Ticket";
    const unitPrice = Number(
      item.unit_price ?? ticketType?.price ?? (isFreeOrder ? 0 : 0)
    );
    const isFree = isFreeOrder || unitPrice <= 0;
    const checkInTime = item.check_in_time || null;

    let status: MyTicketStatus;
    let bucket: "upcoming" | "past";
    if (ended && checkInTime) {
      status = "ATTENDED";
      bucket = "past";
    } else if (ended) {
      status = "EXPIRED";
      bucket = "past";
    } else if (checkInTime) {
      status = "CHECKED IN";
      bucket = "upcoming";
    } else {
      status = "VALID";
      bucket = "upcoming";
    }

    const ticketNumber = guest?.ticket_number || null;
    const guestId = guest?.id || item.guest_id || null;
    const guestName = guest
      ? [guest.first_name, guest.last_name].filter(Boolean).join(" ").trim()
      : "";

    const metaParts = [typeName, location, dateLabel, timeLabel].filter(Boolean);
    const rowMeta = [dateShort, timeLabel].filter(Boolean).join(" · ");
    const rowMetaLine = location
      ? `${rowMeta}${rowMeta ? " | " : ""}${location}`
      : rowMeta;

    rows.push({
      id: item.id,
      orderId: order.id,
      status,
      bucket,
      eventId: event.id,
      eventName: event.name || "Event",
      eventDate: event.date || null,
      eventTime: timeLabel,
      eventLocation: location,
      eventImage,
      ticketDesignConfig: event.ticket_design_config || null,
      ticketTypeName: typeName,
      price: unitPrice,
      priceLabel: formatPriceLabel(typeName, unitPrice, isFree),
      isFree,
      qrPayload: guest?.qr_token ? String(guest.qr_token) : "",
      guestId,
      guestName: guestName || userName || "Guest",
      ticketNumber,
      checkInTime,
      dateLabel,
      timeLabel,
      metaLine: metaParts.join(" · "),
      rowMetaLine,
      countdownLabel: formatCountdown(eventStartMs),
      eventStartMs,
    });
  }

  const upcoming = rows
    .filter((r) => r.bucket === "upcoming")
    .sort((a, b) => a.eventStartMs - b.eventStartMs);
  const past = rows
    .filter((r) => r.bucket === "past")
    .sort((a, b) => b.eventStartMs - a.eventStartMs);

  const soonestValid = upcoming.find((r) => r.status === "VALID") || null;
  const soonestCheckedIn =
    upcoming.find((r) => r.status === "CHECKED IN") || null;
  const highlight = soonestValid || soonestCheckedIn;
  // Past highlight: prefer newest ATTENDED, else newest past row.
  const pastHighlight =
    past.find((r) => r.status === "ATTENDED") || past[0] || null;

  return {
    userName: userName || "Attendee",
    upcoming,
    past,
    highlight,
    pastHighlight,
    stats: {
      upcoming: upcoming.length,
      past: past.length,
      transfer: transferCount,
    },
  };
}

export type PaymentAttemptStatus =
  | "paid"
  | "waiting"
  | "paid_no_tickets"
  | "failed"
  | "cancelled"
  | "expired";

export type PaymentAttemptRow = {
  id: string;
  eventId: string;
  eventName: string;
  ticketsLabel: string;
  amount: number;
  paymentMethod: string;
  createdAt: string;
  status: PaymentAttemptStatus;
  orderId: string | null;
};

function attemptStatus(hold: any, now: number): PaymentAttemptStatus {
  if (hold.status === "completed" && hold.order_id) return "paid";
  if (hold.paid) return "paid_no_tickets";
  if (hold.status === "pending") {
    return new Date(hold.expires_at).getTime() > now ? "waiting" : "expired";
  }
  if (hold.status === "failed") return "failed";
  if (hold.status === "cancelled") return "cancelled";
  return "expired";
}

/**
 * The buyer's marketplace payment attempts (checkout_holds only, so organiser
 * private issue payments never appear). Only attempts that got a payment code.
 */
export async function loadMyPaymentAttempts(
  userId: string,
  limit = 50
): Promise<PaymentAttemptRow[]> {
  if (!userId) return [];
  await expireStalePayments();
  const db = getServerSupabase();
  const { data: holds, error } = await db
    .from("checkout_holds")
    .select(
      "id, event_id, selected_tickets, amount, payment_method, status, paid, order_id, expires_at, created_at, events ( name )"
    )
    .eq("buyer_id", userId)
    .not("payment_code_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  if (!holds?.length) return [];

  const typeIds = [
    ...new Set(holds.flatMap((h: any) => Object.keys(h.selected_tickets || {}))),
  ];
  const typeNames = new Map<string, string>();
  if (typeIds.length) {
    const { data: types } = await db
      .from("ticket_types")
      .select("id, name")
      .in("id", typeIds);
    for (const t of types || []) typeNames.set(t.id, t.name);
  }

  const now = Date.now();
  return holds.map((hold: any) => {
    const event = Array.isArray(hold.events) ? hold.events[0] : hold.events;
    const parts = Object.entries(hold.selected_tickets || {}).map(([id, qty]) => {
      const n = Number(qty) || 0;
      return `${n} × ${typeNames.get(id) || "Ticket"}`;
    });
    return {
      id: hold.id,
      eventId: hold.event_id,
      eventName: event?.name || "Event",
      ticketsLabel: parts.join(", ") || "Ticket",
      amount: Number(hold.amount) || 0,
      paymentMethod: String(hold.payment_method || ""),
      createdAt: hold.created_at,
      status: attemptStatus(hold, now),
      orderId: hold.order_id || null,
    };
  });
}

export async function loadScanHistoryServer(eventId: string, limit = 50) {
  const db = getServerSupabase();
  const scanHistory: any[] = [];
  const listedGuestIds = new Set<string>();

  const { data: guestsCheckIns } = await db
    .from("guests")
    .select(
      `
      id,
      first_name,
      last_name,
      check_in_time,
      check_in_location,
      ticket_types(name)
    `
    )
    .eq("event_id", eventId)
    .not("check_in_time", "is", null)
    .order("check_in_time", { ascending: false })
    .limit(limit);

  if (guestsCheckIns) {
    guestsCheckIns.forEach((guest: any) => {
      listedGuestIds.add(guest.id);
      const checkInDate = new Date(guest.check_in_time);
      scanHistory.push({
        id: guest.id,
        guestName:
          [guest.first_name, guest.last_name]
            .map((part) => String(part || "").trim())
            .filter(Boolean)
            .join(" ") || "Guest",
        ticketType: guest.ticket_types?.name || "Ticket",
        status: "success",
        message: `${guest.ticket_types?.name || "Ticket"} - Checked In`,
        timestamp: checkInDate.toLocaleString([], {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        check_in_time: guest.check_in_time,
        walletAddress: undefined,
      });
    });
  }

  const { data: eventOrders } = await db
    .from("orders")
    .select("id")
    .eq("event_id", eventId);

  if (eventOrders && eventOrders.length > 0) {
    const orderIds = eventOrders.map((o) => o.id);
    const { data: orderItemsCheckIns } = await db
      .from("order_items")
      .select(
        `
        id,
        guest_id,
        check_in_time,
        check_in_location,
        current_owner,
        ticket_types(name),
        orders(buyer_name)
      `
      )
      .in("order_id", orderIds)
      .not("check_in_time", "is", null)
      .order("check_in_time", { ascending: false })
      .limit(limit);

    if (orderItemsCheckIns) {
      orderItemsCheckIns.forEach((item: any) => {
        // 7.1 checks in guests and order_items together; legacy wallet check-in only sets order_items
        if (item.guest_id && listedGuestIds.has(item.guest_id)) return;
        const checkInDate = new Date(item.check_in_time);
        scanHistory.push({
          id: item.id,
          guestName: item.orders?.buyer_name || "Unknown",
          ticketType: item.ticket_types?.name || "Ticket",
          status: "success",
          message: `${item.ticket_types?.name || "Ticket"} - Checked In`,
          timestamp: checkInDate.toLocaleString([], {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          check_in_time: item.check_in_time,
          walletAddress: item.current_owner,
        });
      });
    }
  }

  return scanHistory
    .sort(
      (a, b) =>
        new Date(b.check_in_time).getTime() -
        new Date(a.check_in_time).getTime()
    )
    .slice(0, limit);
}
