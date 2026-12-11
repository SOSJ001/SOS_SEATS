/**
 * POST /api/staff/[staffId]/label
 * body: { label }  Empty clears the gate label. Max 80 characters.
 */
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { setStaffLabel } from "$lib/server/staff";
import { requireOrganizer, readJson, staffResponse } from "$lib/server/staff/http";

export const POST: RequestHandler = async ({ params, request, locals }) => {
  const organizerId = requireOrganizer(locals);
  if (organizerId instanceof Response) return organizerId;

  const body = await readJson(request);
  if (body instanceof Response) return body;
  if (!("label" in body)) {
    return json({ success: false, error: "Enter a label", field: "label" }, { status: 400 });
  }

  return staffResponse(await setStaffLabel(organizerId, params.staffId, body.label));
};
