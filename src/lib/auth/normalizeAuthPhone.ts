/**
 * Turn a typed phone into E.164 for the listed auth countries.
 * A letter is not a phone. Wallet and payout flows keep normalizeSlPhone.
 * Door staff uses this too, then keeps only Sierra Leone, Nigeria, Ghana, and the UK.
 */
import {
  AUTH_COUNTRIES,
  countryByDial,
  type AuthCountry,
} from "./countries";

const BY_LENGTH = [...AUTH_COUNTRIES].sort(
  (a, b) => b.dialDigits.length - a.dialDigits.length,
);

export type PhoneNorm =
  | { ok: true; e164: string }
  | { ok: false; phone: true; error: string }
  | { ok: false; phone: false };

function fits(country: AuthCountry, national: string): boolean {
  const n = national.length;
  if (Array.isArray(country.national)) {
    return n >= country.national[0] && n <= country.national[1];
  }
  return n === country.national;
}

function stripTrunk(national: string): string {
  return national.startsWith("0") ? national.slice(1) : national;
}

function lengthPhrase(country: AuthCountry): string {
  if (Array.isArray(country.national)) {
    return `${country.national[0]} to ${country.national[1]} digits`;
  }
  return `${country.national} digits`;
}

function phoneError(country: AuthCountry): PhoneNorm {
  return {
    ok: false,
    phone: true,
    error: `${country.name} numbers use ${lengthPhrase(country)} after ${country.dial}.`,
  };
}

/**
 * @param dial Selected chip, such as `+234`. Omit it for forgot-password and Telegram.
 */
export function normalizeAuthPhone(input: string, dial?: string | null): PhoneNorm {
  if (typeof input !== "string" || !input.trim()) {
    return { ok: false, phone: true, error: "Phone number is required" };
  }

  let raw = input.trim().replace(/[\s\-()]/g, "");
  if (/[a-z]/i.test(raw)) return { ok: false, phone: false };
  if (raw.startsWith("00")) raw = `+${raw.slice(2)}`;
  if (!/^\+?\d+$/.test(raw)) return { ok: false, phone: false };

  const explicit = raw.startsWith("+");
  const body = explicit ? raw.slice(1) : raw;

  let prefixCountry: AuthCountry | null = null;
  for (const country of BY_LENGTH) {
    if (!body.startsWith(country.dialDigits)) continue;
    const national = stripTrunk(body.slice(country.dialDigits.length));
    if (fits(country, national)) {
      return { ok: true, e164: `+${country.dialDigits}${national}` };
    }
    if (!prefixCountry) prefixCountry = country;
  }

  if (explicit) {
    if (prefixCountry) return phoneError(prefixCountry);
    return { ok: false, phone: true, error: "Enter a valid phone number." };
  }

  const selected = dial ? countryByDial(dial) : null;
  if (selected) {
    if (body.startsWith(selected.dialDigits)) {
      const national = stripTrunk(body.slice(selected.dialDigits.length));
      if (fits(selected, national)) {
        return { ok: true, e164: `+${selected.dialDigits}${national}` };
      }
      return phoneError(selected);
    }
    const national = stripTrunk(body);
    if (fits(selected, national)) {
      return { ok: true, e164: `+${selected.dialDigits}${national}` };
    }
    return phoneError(selected);
  }

  const sierraLeone = AUTH_COUNTRIES.find((country) => country.code === "SL");
  if (sierraLeone) {
    const national = stripTrunk(body);
    if (fits(sierraLeone, national)) {
      return { ok: true, e164: `+232${national}` };
    }
  }

  return { ok: false, phone: false };
}
