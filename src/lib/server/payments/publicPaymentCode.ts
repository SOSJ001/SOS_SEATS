/**
 * Browser-safe payment-code fields.
 * The Monime object also carries phone, metadata, and settlement ids.
 * Do not import from client components.
 */

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export type PublicPaymentCode = {
  id: string;
  status: string;
  ussdCode: string;
  expireTime: string | null;
  amount: { currency: string; value: number } | null;
};

export function publicPaymentCode(data: unknown): PublicPaymentCode | null {
  const rec = asRecord(data);
  if (!rec) return null;
  const id = text(rec.id);
  if (!id) return null;
  const amountRec = asRecord(rec.amount);
  const currency = text(amountRec?.currency);
  const value = Number(amountRec?.value);
  return {
    id,
    status: text(rec.status).toLowerCase(),
    ussdCode: text(rec.ussdCode),
    expireTime: text(rec.expireTime) || null,
    amount:
      currency && Number.isFinite(value)
        ? { currency, value }
        : null,
  };
}

export function publicPaymentCodeStatus(data: unknown): {
  id: string;
  status: string;
} | null {
  const pub = publicPaymentCode(data);
  if (!pub) return null;
  return { id: pub.id, status: pub.status };
}

export function paymentCodeSettled(status: unknown): boolean {
  const value = String(status || "")
    .trim()
    .toLowerCase();
  return value === "completed" || value === "paid" || value === "processed";
}
