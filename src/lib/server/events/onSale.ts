import { isEventOver } from "$lib/eventEnd";

type SaleEvent = {
  status?: string | null;
  event_visibility?: string | null;
  sales_state?: string | null;
  date?: string | null;
  rawDate?: string | null;
  dateRaw?: string | null;
  time?: string | null;
  end_time?: string | null;
  endTime?: string | null;
} | null | undefined;

function statusOf(event: SaleEvent) {
  return String(event?.status || "").toLowerCase();
}

function visibilityOf(event: SaleEvent) {
  return String(event?.event_visibility || "public").toLowerCase();
}

function salesStateOf(event: SaleEvent) {
  return String(event?.sales_state || "open").toLowerCase();
}

/** Can they buy? Published, sales open, public, and the event has not ended. */
export function canBuyEvent(event: SaleEvent): boolean {
  if (!event) return false;
  return (
    statusOf(event) === "published" &&
    salesStateOf(event) === "open" &&
    visibilityOf(event) === "public" &&
    !isEventOver(event)
  );
}

/**
 * Still open for marketplace viewing and sharing.
 * Published or live, public, and the event has not ended.
 * Pause and closed do not close the page.
 */
export function isEventOpenForMarketplace(event: SaleEvent): boolean {
  if (!event) return false;
  const status = statusOf(event);
  return (
    (status === "published" || status === "live") &&
    visibilityOf(event) === "public" &&
    !isEventOver(event)
  );
}

/** Sharing stays allowed while the event is still open for marketplace viewing. */
export function canShareMarketplaceEvent(event: SaleEvent): boolean {
  return isEventOpenForMarketplace(event);
}

/** Buying check. Live events are not sellable. */
export function isEventOnSale(event: SaleEvent): boolean {
  return canBuyEvent(event);
}

/** New private issue: private event, sales open, and the event has not ended. */
export function canIssuePrivateTickets(event: SaleEvent): boolean {
  if (!event) return false;
  return (
    visibilityOf(event) === "private" &&
    salesStateOf(event) === "open" &&
    !isEventOver(event)
  );
}
