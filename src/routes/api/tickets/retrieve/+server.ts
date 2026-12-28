/**
 * Guest ticket lookup by payer phone + SMS receipt.
 * channel_reference is the Monime order number for Orange Money and AfriMoney.
 * channel_reference_alt is the mobile money operator transaction ID.
 * A match on either column is enough. No session. Misses return a generic 404.
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { getServerSupabase } from "$lib/server/db";
import {
  normalizeMonimeOrderNumber,
  normalizeChannelReference,
  normalizePayerMsisdn,
} from "$lib/server/payments";
import {
  TOO_MANY_ATTEMPTS,
  clientIp,
  hashKey,
  ipKey,
  rateHit,
  rateRetryAfterSeconds,
} from "$lib/server/security/rateLimit";

const NOT_FOUND = { success: false as const };
const RETRIEVE_WINDOW_S = 15 * 60;
const RETRIEVE_IP_LIMIT = 20;
const RETRIEVE_PAIR_LIMIT = 8;

type TicketRow = {
  orderItemId: string;
  ticketType: string | null;
  ticketNumber: string | null;
  qrToken: string | null;
};

/** Same mapping as resolve_ticket_owner: web3 buyer becomes the linked Auth id. */
async function resolveOriginalBuyer(
  db: ReturnType<typeof getServerSupabase>,
  buyerId: string | null | undefined
): Promise<string | null> {
  if (!buyerId) return null;
  const { data } = await db
    .from("web3_users")
    .select("linked_auth_user_id")
    .eq("id", buyerId)
    .maybeSingle();
  if (data) return (data.linked_auth_user_id as string | null) || null;
  return buyerId;
}

/** Null owner is not a transfer. A set owner must still be the original buyer. */
function ticketStillWithOriginalBuyer(
  ownerUserId: string | null | undefined,
  originalBuyerId: string | null
): boolean {
  if (!ownerUserId) return true;
  return Boolean(originalBuyerId) && ownerUserId === originalBuyerId;
}

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
  let body: { phone?: unknown; receipt?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ success: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const phoneRaw = typeof body.phone === "string" ? body.phone : "";
  const receiptRaw = typeof body.receipt === "string" ? body.receipt : "";
  const payerMsisdn = normalizePayerMsisdn(phoneRaw);
  const receiptKeys = [
    ...new Set(
      [
        normalizeMonimeOrderNumber(receiptRaw),
        normalizeChannelReference(receiptRaw),
      ].filter((value): value is string => Boolean(value))
    ),
  ];

  const ip = clientIp(getClientAddress);
  const pairKey = hashKey(`${ipKey(ip)}:${payerMsisdn || phoneRaw.trim()}`);
  try {
    const ipOk = await rateHit(
      "retrieve:ip",
      ipKey(ip),
      RETRIEVE_IP_LIMIT,
      RETRIEVE_WINDOW_S
    );
    const pairOk = await rateHit(
      "retrieve:pair",
      pairKey,
      RETRIEVE_PAIR_LIMIT,
      RETRIEVE_WINDOW_S
    );
    if (!ipOk || !pairOk) {
      let retryAfterSeconds = RETRIEVE_WINDOW_S;
      try {
        const waits: number[] = [];
        if (!ipOk) {
          waits.push(
            await rateRetryAfterSeconds(
              "retrieve:ip",
              ipKey(ip),
              RETRIEVE_IP_LIMIT,
              RETRIEVE_WINDOW_S
            )
          );
        }
        if (!pairOk) {
          waits.push(
            await rateRetryAfterSeconds(
              "retrieve:pair",
              pairKey,
              RETRIEVE_PAIR_LIMIT,
              RETRIEVE_WINDOW_S
            )
          );
        }
        const longest = Math.max(0, ...waits);
        if (longest > 0) retryAfterSeconds = longest;
      } catch (retryErr) {
        console.error(
          "ticket retrieve retry time failed",
          retryErr instanceof Error ? retryErr.message : retryErr
        );
      }
      return json(
        { success: false, error: TOO_MANY_ATTEMPTS, retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }
  } catch (err) {
    console.error(
      "ticket retrieve rate limit failed",
      err instanceof Error ? err.message : err
    );
    return json(NOT_FOUND, { status: 404 });
  }

  if (!payerMsisdn || !receiptKeys.length) {
    return json(NOT_FOUND, { status: 404 });
  }

  const db = getServerSupabase();
  const receiptFilter = receiptKeys
    .flatMap((value) => {
      const quoted = `"${value.replace(/"/g, "")}"`;
      return [
        `channel_reference.eq.${quoted}`,
        `channel_reference_alt.eq.${quoted}`,
      ];
    })
    .join(",");
  const { data: order, error } = await db
    .from("orders")
    .select("id, order_number, event_id, buyer_id, payment_status, payment_method")
    .eq("payer_msisdn", payerMsisdn)
    .or(receiptFilter)
    .eq("payment_status", "completed")
    .neq("payment_method", "free")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("ticket retrieve lookup failed", error.message);
    return json(NOT_FOUND, { status: 404 });
  }
  if (!order) {
    return json(NOT_FOUND, { status: 404 });
  }

  const originalBuyerId = await resolveOriginalBuyer(db, order.buyer_id);
  const { data: items, error: itemsError } = await db
    .from("order_items")
    .select(
      `
      id,
      guest_id,
      owner_user_id,
      ticket_types ( name ),
      guests ( ticket_number, qr_token )
    `
    )
    .eq("order_id", order.id);

  if (itemsError) {
    console.error("ticket retrieve items lookup failed", itemsError.message);
    return json(NOT_FOUND, { status: 404 });
  }

  const tickets: TicketRow[] = (items || [])
    .filter((item) => ticketStillWithOriginalBuyer(item.owner_user_id, originalBuyerId))
    .map((item) => {
      const type = item.ticket_types as { name?: string } | { name?: string }[] | null;
      const guest = item.guests as
        | { ticket_number?: string; qr_token?: string }
        | { ticket_number?: string; qr_token?: string }[]
        | null;
      const typeName = Array.isArray(type) ? type[0]?.name : type?.name;
      const guestRow = Array.isArray(guest) ? guest[0] : guest;
      return {
        orderItemId: String(item.id),
        ticketType: typeName || null,
        ticketNumber: guestRow?.ticket_number ? String(guestRow.ticket_number) : null,
        qrToken: guestRow?.qr_token ? String(guestRow.qr_token) : null,
      };
    });

  if (!tickets.length) {
    return json(NOT_FOUND, { status: 404 });
  }

  const ticketTypes = [
    ...new Set(tickets.map((t) => t.ticketType).filter(Boolean)),
  ];

  const { data: eventRow } = await db
    .from("events")
    .select("id, name, date, time, location, ticket_design_config")
    .eq("id", order.event_id)
    .maybeSingle();

  return json({
    success: true,
    orderId: order.id,
    orderNumber: order.order_number,
    eventId: order.event_id,
    ticketType: ticketTypes[0] || null,
    ticketTypes,
    tickets,
    event: eventRow
      ? {
          id: eventRow.id,
          name: eventRow.name || "",
          date: eventRow.date || "",
          time: eventRow.time || "",
          location: eventRow.location || "",
          ticketDesignConfig: eventRow.ticket_design_config || null,
        }
      : null,
  });
};
