// @ts-nocheck
/**
 * Maps a `loadUserEvents` row to the shape used by OrganiserEventCard and the
 * dashboard / events list stats.
 */
import { isPrivateEvent, isPrivateInviteName } from "$lib/eventVisibility.js";
import { isEventOver } from "$lib/eventEnd";

export const isActiveStatus = (status) => status === "published" || status === "live";

/** Cover and list pill for a display status. */
export function coverStatus(status) {
  const key = String(status || "draft").toLowerCase();
  if (key === "published" || key === "live") {
    return { label: "Live", pulse: true, pill: "bg-emerald-600 text-white" };
  }
  if (key === "completed") {
    return { label: "Past", pulse: false, pill: "bg-slate-600 text-white" };
  }
  if (key === "cancelled") {
    return { label: "Cancelled", pulse: false, pill: "bg-rose-600 text-white" };
  }
  return { label: "Draft", pulse: false, pill: "bg-amber-500 text-white" };
}

/**
 * A public link only opens for public events that are published or live
 * (anon cannot read drafts or private events). Private events are invite only.
 * @param {{ status?: string, dbStatus?: string, event_visibility?: string } | null | undefined} event
 */
export function canShareEvent(event) {
  if (!event) return false;
  const status = String(event.dbStatus || event.status || "").toLowerCase();
  if ((event.event_visibility || "public") !== "public" || !isActiveStatus(status)) {
    return false;
  }
  return !isEventOver({
    date: event.rawDate || event.dateRaw || event.date,
    time: event.time || event.timeRaw,
    end_time: event.end_time,
  });
}

/** Today as YYYY-MM-DD in Sierra Leone time (same rule as the door scanner). */
export function todayInFreetown(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Freetown",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** True when the event's day is before today; events stay current for their whole day. */
export function isPastDate(date, today = todayInFreetown()) {
  return !!date && String(date).slice(0, 10) < today;
}

/** "Apr 12 · 18:00" (or "Apr 12" without a time). */
export function formatEventDate(date, time) {
  if (!date) return "Date not set";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "Date not set";
  const day = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return time ? `${day} · ${String(time).slice(0, 5)}` : day;
}

export function mapOrganiserEvent(event) {
  const types = event.ticket_types || [];
  const stats = event.realTimeStats;
  const ticketsSold = stats
    ? Number(stats.totalTicketsSold) || 0
    : types.reduce((sum, t) => sum + (Number(t.sold_quantity) || 0), 0);
  const revenueValue = stats
    ? Number(stats.totalRevenue) || 0
    : types.reduce((sum, t) => sum + (Number(t.price) || 0) * (Number(t.sold_quantity) || 0), 0);
  const sellableCapacity =
    Number(event.total_capacity) ||
    types
      .filter((t) => !isPrivateInviteName(t.name))
      .reduce(
        (sum, t) =>
          sum +
          (Number(t.is_active === false ? t.sold_quantity : t.quantity) || 0),
        0,
      );
  const invitesIssued = types
    .filter((t) => isPrivateInviteName(t.name))
    .reduce((sum, t) => sum + (Number(t.sold_quantity) || 0), 0);
  const capacity = isPrivateEvent(event)
    ? sellableCapacity + invitesIssued
    : sellableCapacity;

  const rawStatus = (event.status || "draft").toLowerCase();
  const isPast = isEventOver({
    date: event.date,
    time: event.time,
    end_time: event.end_time,
  });
  const sellable = types.filter((t) => !isPrivateInviteName(t.name));
  const activePrices = sellable
    .filter((t) => t.is_active !== false)
    .map((t) => Number(t.price))
    .filter((n) => Number.isFinite(n));
  let priceLabel = "";
  if (event.is_free_event) {
    priceLabel = "Free";
  } else if (activePrices.length) {
    const lowest = Math.min(...activePrices);
    priceLabel = lowest <= 0 ? "Free" : `NLe ${lowest.toLocaleString()}`;
  }

  return {
    id: event.id,
    title: event.name || "Untitled event",
    date: formatEventDate(event.date, event.time),
    dateRaw: dateKey(event.date),
    timeRaw: timeKey(event.time),
    time: event.time,
    end_time: event.end_time,
    location: event.location || "",
    image: event.image?.file_path || null,
    // Display-only: past published/live events read as ended. The database status is unchanged.
    status: isPast && isActiveStatus(rawStatus) ? "completed" : rawStatus,
    dbStatus: rawStatus,
    event_visibility: event.event_visibility || "public",
    isPrivate: isPrivateEvent(event),
    isPast,
    ticketNames: sellable.map((t) => String(t.name || "").trim()).filter(Boolean),
    priceLabel,
    ticketsSold,
    capacity,
    revenueValue,
    createdAt: event.created_at || null,
  };
}

/** YYYY-MM-DD prefix, or "" when the value is not a calendar date. */
function dateKey(date) {
  const raw = String(date || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
}

/** HH:MM, so 18:00 and 18:00:00 sort together. */
function timeKey(time) {
  const raw = String(time || "").slice(0, 5);
  return /^\d{2}:\d{2}$/.test(raw) ? raw : "";
}
