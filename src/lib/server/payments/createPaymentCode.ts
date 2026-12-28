/**
 * Kit Monime payment-code create (roadmap 5.2 / FR-14 / FR-15).
 * Do not import from client components.
 */
import { randomUUID } from "crypto";
import { getMonimeCredentials } from "./monimeEnv";

export type CreatePaymentCodeInput = {
  name: string;
  amount: { currency: string; value: number };
  mode?: "one_time" | "recurrent";
  duration?: string;
  authorizedProviders?: string[];
  authorizedPhoneNumber?: string;
  metadata?: Record<string, unknown>;
  reference?: string;
};

export type CreatePaymentCodeResult =
  | { ok: true; data: unknown }
  | {
      ok: false;
      error: string;
      status: number;
      details?: unknown;
      isInfrastructureError?: boolean;
    };

const MONIME_NAME_MIN = 3;
const MONIME_NAME_MAX = 64;
const MONIME_REFERENCE_MAX = 64;
const MONIME_META_VALUE_MAX = 100;
const OMIT_META_KEYS = new Set(["selected_tickets", "ticket_details"]);
const TRUNCATE_META_KEYS = new Set(["buyer_name", "event_name", "phone"]);

function clip(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value;
}

function sanitizePaymentCodeName(name: unknown): string {
  const trimmed = String(name || "").trim() || "SOS SEATS";
  const clipped = clip(trimmed, MONIME_NAME_MAX);
  return clipped.length >= MONIME_NAME_MIN ? clipped : "SOS SEATS";
}

function sanitizeReference(reference: unknown): string | undefined {
  if (reference == null) return undefined;
  const value = String(reference).trim();
  if (!value) return undefined;
  return clip(value, MONIME_REFERENCE_MAX);
}

function sanitizeMetadata(
  input: Record<string, unknown> | undefined
): { ok: true; metadata: Record<string, string> } | { ok: false; error: string } {
  const metadata: Record<string, string> = { source: "sos_seats" };
  for (const [key, raw] of Object.entries(input || {})) {
    if (OMIT_META_KEYS.has(key) || raw == null) continue;
    if (typeof raw === "object") continue;
    let value = String(raw).trim();
    if (!value) continue;
    if (value.length > MONIME_META_VALUE_MAX) {
      if (!TRUNCATE_META_KEYS.has(key)) {
        return {
          ok: false,
          error: `Metadata value for ${key} is longer than ${MONIME_META_VALUE_MAX} characters`,
        };
      }
      value = value.slice(0, MONIME_META_VALUE_MAX);
    }
    metadata[key] = value;
  }
  return { ok: true, metadata };
}

export async function createPaymentCode(
  input: CreatePaymentCodeInput
): Promise<CreatePaymentCodeResult> {
  const creds = getMonimeCredentials();
  if (!creds) {
    return {
      ok: false,
      error: "Monime API credentials not configured",
      status: 500,
    };
  }

  const sanitizedMetadata = sanitizeMetadata({
    source: "sos_seats",
    ...(input.metadata || {}),
  });
  if (!sanitizedMetadata.ok) {
    return {
      ok: false,
      error: sanitizedMetadata.error,
      status: 400,
    };
  }

  const isPrivateIssue =
    String(input.metadata?.purpose || "").trim() === "private_issue";
  const authorizedPhoneNumber = isPrivateIssue
    ? ""
    : String(input.authorizedPhoneNumber || "").trim();
  const authorizedProviders = Array.isArray(input.authorizedProviders)
    ? input.authorizedProviders.filter((id) => String(id || "").trim())
    : [];
  const paymentCodeRequest = {
    name: sanitizePaymentCodeName(input.name),
    mode: input.mode || "one_time",
    amount: input.amount,
    duration: input.duration || "30m",
    enable: true,
    // Live Monime rejects any authorizedProviders value, including ["m17"],
    // when authorizedPhoneNumber is present. Omit the field for locked codes.
    ...(!authorizedPhoneNumber && authorizedProviders.length
      ? { authorizedProviders }
      : {}),
    ...(authorizedPhoneNumber ? { authorizedPhoneNumber } : {}),
    reference: sanitizeReference(input.reference),
    metadata: sanitizedMetadata.metadata,
  };

  const maxRetries = 3;
  let lastError: unknown = null;
  let lastStatus = 500;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const idempotencyKey = randomUUID();

    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }

    const response = await fetch("https://api.monime.io/v1/payment-codes", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.apiKey}`,
        "Content-Type": "application/json",
        "Monime-Space-Id": creds.spaceId,
        "Monime-Version": "caph.2025-08-23",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(paymentCodeRequest),
    });

    lastStatus = response.status;

    if (response.ok) {
      const paymentCode = await response.json();
      return { ok: true, data: paymentCode.result };
    }

    const errorData = await response.json().catch(() => ({}));
    lastError = errorData;

    const msg =
      typeof errorData === "object" &&
      errorData &&
      "error" in errorData &&
      typeof (errorData as { error?: { message?: string } }).error?.message ===
        "string"
        ? (errorData as { error: { message: string } }).error.message
        : "";

    const isTransientError =
      response.status === 500 && msg.includes("CROSSSLOT");

    if (!isTransientError || attempt === maxRetries - 1) {
      break;
    }
  }

  const errObj =
    lastError && typeof lastError === "object"
      ? (lastError as {
          error?: { message?: string };
          message?: string;
        })
      : null;

  const errorMessage =
    errObj?.error?.message ||
    errObj?.message ||
    "Failed to create payment code. This may be a temporary Monime infrastructure issue.";

  const isInfrastructureError = Boolean(
    errObj?.error?.message?.includes("CROSSSLOT")
  );

  const userMessage = isInfrastructureError
    ? "Monime payment service is experiencing issues. Please try again in a moment or contact support if the problem persists."
    : errorMessage;

  return {
    ok: false,
    error: userMessage,
    status: lastStatus || 500,
    details: lastError,
    isInfrastructureError,
  };
}
