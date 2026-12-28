/**
 * GET a Monime payment. Used when a payment code still exposes paymentId.
 * Do not import from client components.
 */
import { getMonimeCredentials } from "./monimeEnv";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

export async function fetchPaymentFromMonime(
  paymentId: string
): Promise<Record<string, unknown> | null> {
  const id = String(paymentId || "").trim();
  if (!id) return null;
  const creds = getMonimeCredentials();
  if (!creds) return null;
  const response = await fetch(
    `https://api.monime.io/v1/payments/${encodeURIComponent(id)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${creds.apiKey}`,
        "Monime-Space-Id": creds.spaceId,
        "Monime-Version": "caph.2025-08-23",
      },
    }
  );
  if (!response.ok) return null;
  const json = await response.json().catch(() => null);
  const result = asRecord(json)?.result ?? json;
  return asRecord(result);
}
