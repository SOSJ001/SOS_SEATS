// @ts-nocheck
/**
 * Shared Freetown event-end helpers. Sierra Leone stays on GMT, so UTC and
 * Freetown stay aligned. Safe for client and server.
 */

function pad(n) {
  return String(n).padStart(2, "0");
}

function parseDay(dateRaw) {
  const day = String(dateRaw || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return null;
  return { day, y, m, d };
}

function parseClock(timeRaw) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(timeRaw || ""));
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = Number(match[3] || 0);
  if (hh > 23 || mm > 59 || ss > 59) return null;
  return { hh, mm, ss, label: `${pad(hh)}:${pad(mm)}:${pad(ss)}` };
}

function addDays(day, days) {
  const parsed = parseDay(day);
  if (!parsed) return null;
  const next = new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d + days));
  return next.toISOString().slice(0, 10);
}

function clockValue(clock) {
  return clock.hh * 3600 + clock.mm * 60 + clock.ss;
}

/** Start plus 6 hours, wrapping past midnight. */
export function defaultEndTime(startTime) {
  const start = parseClock(startTime) || { hh: 0, mm: 0, ss: 0 };
  const total = (clockValue(start) + 6 * 3600) % 86400;
  const hh = Math.floor(total / 3600);
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  return `${pad(hh)}:${pad(mm)}`;
}

export function eventDateOf(event) {
  return event?.date || event?.rawDate || event?.dateRaw || "";
}

export function eventEndTimeOf(event) {
  const end = event?.end_time || event?.endTime;
  if (end) return String(end);
  return defaultEndTime(event?.time);
}

/**
 * Instant the event ends. Overnight when end_time is earlier than start time.
 * @returns {number | null}
 */
export function eventEndMs(event) {
  const day = parseDay(eventDateOf(event));
  if (!day) return null;
  const start = parseClock(event?.time) || { hh: 0, mm: 0, ss: 0, label: "00:00:00" };
  const end = parseClock(eventEndTimeOf(event));
  if (!end) return null;
  const endDay = clockValue(end) < clockValue(start) ? addDays(day.day, 1) : day.day;
  const parsedEnd = parseDay(endDay);
  if (!parsedEnd) return null;
  return Date.UTC(parsedEnd.y, parsedEnd.m - 1, parsedEnd.d, end.hh, end.mm, end.ss);
}

export function eventStartMs(event) {
  const day = parseDay(eventDateOf(event));
  if (!day) return null;
  const start = parseClock(event?.time) || { hh: 0, mm: 0, ss: 0 };
  return Date.UTC(day.y, day.m - 1, day.d, start.hh, start.mm, start.ss);
}

/** True when current Freetown time is at or after date plus end_time. */
export function isEventOver(event, now = Date.now()) {
  const end = eventEndMs(event);
  if (end == null) return false;
  return now >= end;
}

export function isEventStarted(event, now = Date.now()) {
  const start = eventStartMs(event);
  if (start == null) return false;
  return now >= start;
}

export function payoutEndMs(event) {
  if (event?.payout_end_at || event?.payoutEndAt) {
    const snap = new Date(event.payout_end_at || event.payoutEndAt).getTime();
    if (Number.isFinite(snap)) return snap;
  }
  return eventEndMs(event);
}

/**
 * Hub overview passes a display `date`, so escrow timing must use `rawDate`.
 * @returns {number | null}
 */
export function escrowReleaseMs(event) {
  const end = payoutEndMs({
    date: event?.rawDate,
    time: event?.time,
    end_time: event?.end_time,
    payout_end_at: event?.payout_end_at,
  });
  if (end == null) return null;
  return end + 24 * 60 * 60 * 1000;
}

export function formatEscrowRelease(ms) {
  if (ms == null || !Number.isFinite(ms)) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}

export function isEscrowUnlocked(event, now = Date.now()) {
  if (String(event?.status || "").toLowerCase() === "cancelled") return false;
  const releaseMs = escrowReleaseMs(event);
  return releaseMs != null && now >= releaseMs;
}
