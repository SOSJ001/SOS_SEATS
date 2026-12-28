/**
 * Cancel an unused Monime payment code.
 * Live Monime rejects DELETE for an active code, so an unused pending code is
 * disabled with enable: false. Paid or in-progress codes stay untouched.
 * Do not import from client components.
 */
import { getMonimeCredentials, type MonimeCredentials } from "./monimeEnv";

export type CancelPaymentCodeResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; status: number };

const ENDED_STATUSES = new Set(["cancelled", "expired", "completed", "failed"]);

function monimeHeaders(creds: MonimeCredentials): Record<string, string> {
  return {
    Authorization: `Bearer ${creds.apiKey}`,
    "Content-Type": "application/json",
    "Monime-Space-Id": creds.spaceId,
    "Monime-Version": "caph.2025-08-23",
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function errorMessage(data: unknown, fallback: string): string {
  const record = asRecord(data);
  const nested = asRecord(record?.error);
  if (typeof nested?.message === "string" && nested.message) return nested.message;
  if (typeof record?.message === "string" && record.message) return record.message;
  return fallback;
}

async function readPaymentCode(
  codeId: string,
  creds: MonimeCredentials
): Promise<{ missing: boolean; code: Record<string, unknown> | null; status: number }> {
  const response = await fetch(
    `https://api.monime.io/v1/payment-codes/${encodeURIComponent(codeId)}`,
    { method: "GET", headers: monimeHeaders(creds) }
  );
  if (response.status === 404) return { missing: true, code: null, status: 404 };
  const json = await response.json().catch(() => null);
  const result = asRecord(asRecord(json)?.result) || asRecord(json);
  return { missing: false, code: response.ok ? result : null, status: response.status };
}

function codeEnded(code: Record<string, unknown> | null): boolean {
  if (!code) return false;
  if (code.enable === false) return true;
  return ENDED_STATUSES.has(String(code.status || "").toLowerCase());
}

export async function cancelMonimePaymentCode(
  codeId: string
): Promise<CancelPaymentCodeResult> {
  const creds = getMonimeCredentials();
  if (!creds) {
    return { ok: false, error: "Monime API credentials not configured", status: 500 };
  }

  const headers = monimeHeaders(creds);
  const deleted = await fetch(
    `https://api.monime.io/v1/payment-codes/${encodeURIComponent(codeId)}`,
    { method: "DELETE", headers }
  );

  if (deleted.ok) {
    const data = await deleted.json().catch(() => ({}));
    return { ok: true, data };
  }

  const deleteError = await deleted.json().catch(() => ({}));
  const current = await readPaymentCode(codeId, creds);
  if (current.missing || codeEnded(current.code)) {
    return { ok: true, data: current.code };
  }

  const status = String(current.code?.status || "").toLowerCase();
  if (status === "processing" || status === "processed") {
    return {
      ok: false,
      error: "This payment is already in progress.",
      status: 409,
    };
  }

  if (status && status !== "pending") {
    return {
      ok: false,
      error: errorMessage(deleteError, "Failed to cancel payment code"),
      status: deleted.status || 400,
    };
  }

  const patched = await fetch(
    `https://api.monime.io/v1/payment-codes/${encodeURIComponent(codeId)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({ enable: false }),
    }
  );
  const patchJson = await patched.json().catch(() => ({}));
  const patchResult = asRecord(asRecord(patchJson)?.result) || asRecord(patchJson);

  if (patched.ok && (patchResult?.enable === false || codeEnded(patchResult))) {
    return { ok: true, data: patchResult };
  }

  const confirmed = await readPaymentCode(codeId, creds);
  if (confirmed.missing || codeEnded(confirmed.code)) {
    return { ok: true, data: confirmed.code };
  }

  return {
    ok: false,
    error: errorMessage(patchJson, errorMessage(deleteError, "Failed to cancel payment code")),
    status: patched.status || deleted.status || 400,
  };
}
