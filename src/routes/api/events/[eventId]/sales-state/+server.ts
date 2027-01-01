import { json } from "@sveltejs/kit";
import { assertEventOwnedByUser } from "$lib/server/events";
import { getServerSupabase } from "$lib/server/db";

const SALES_STATES = ["open", "paused", "closed"];

/** Owner-only sales toggle. No other event fields can change here. */
export async function PUT({ request, locals, params }) {
  const userId = locals.userId;
  const eventId = params.eventId;
  if (!userId) {
    return json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!eventId) {
    return json({ success: false, error: "Event ID is required" }, { status: 400 });
  }
  if (!(await assertEventOwnedByUser(eventId, userId))) {
    return json(
      { success: false, error: "Event not found or unauthorized" },
      { status: 403 }
    );
  }

  let body: { sales_state?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const next = String(body?.sales_state || "").toLowerCase();
  if (!SALES_STATES.includes(next)) {
    return json({ success: false, error: "Invalid sales state" }, { status: 400 });
  }

  const db = getServerSupabase();
  const { data: event, error } = await db
    .from("events")
    .select("id, sales_state")
    .eq("id", eventId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !event) {
    return json(
      { success: false, error: "Event not found or unauthorized" },
      { status: 403 }
    );
  }

  const current = String(event.sales_state || "open").toLowerCase();
  if (current === "closed" && next !== "closed") {
    return json(
      {
        success: false,
        error: "Sales are closed for this event and can't be reopened",
      },
      { status: 400 }
    );
  }

  const { error: updateError } = await db
    .from("events")
    .update({ sales_state: next, updated_at: new Date().toISOString() })
    .eq("id", eventId)
    .eq("user_id", userId);
  if (updateError) {
    return json(
      { success: false, error: "Could not update sales" },
      { status: 500 }
    );
  }

  return json({ success: true, sales_state: next });
}
