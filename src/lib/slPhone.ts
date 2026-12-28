/** Mobile-money prefixes: Orange SL 071-076/078/079, Africell SL 030/033/070/077/080/088/090/099. */
export const SL_MM_PREFIXES = {
  orange_money: ["071", "072", "073", "074", "075", "076", "078", "079"],
  afrimoney: ["030", "033", "070", "077", "080", "088", "090", "099"],
} as const;

export type SlPaymentMethod = keyof typeof SL_MM_PREFIXES;

export function slMmPrefixHint(method: string): string {
  return method === "afrimoney"
    ? "Africell SL (030 / 033 / 070 / 077 / 080 / 088 / 090 / 099)"
    : "Orange SL (071 / 072 / 073 / 074 / 075 / 076 / 078 / 079)";
}

function localPhoneDigits(raw: string): string {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("232")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

function methodForPrefix(prefix: string): SlPaymentMethod | null {
  if ((SL_MM_PREFIXES.orange_money as readonly string[]).includes(prefix)) {
    return "orange_money";
  }
  if ((SL_MM_PREFIXES.afrimoney as readonly string[]).includes(prefix)) {
    return "afrimoney";
  }
  return null;
}

/** Network from the first two local digits, once that prefix is known. */
export function slPaymentMethodForPhonePrefix(
  raw: string
): SlPaymentMethod | null {
  const digits = localPhoneDigits(raw);
  if (digits.length < 2) return null;
  return methodForPrefix(`0${digits.slice(0, 2)}`);
}

/** Network for a Sierra Leone MSISDN, or null if the prefix is not mapped. */
export function slPaymentMethodForPhone(
  raw: string
): SlPaymentMethod | null {
  const e164 = formatSlPhone(raw);
  if (!e164) return null;
  return methodForPrefix(`0${e164.slice(4, 6)}`);
}

export function slPhoneMatchesPaymentMethod(
  raw: string,
  method: string
): boolean {
  return slPaymentMethodForPhone(raw) === method;
}

/** Normalise a Sierra Leone number to +232XXXXXXXX, or null if invalid. */
export function formatSlPhone(raw: string): string | null {
  let phone = String(raw || "").trim().replace(/[\s\-()]/g, "");
  if (phone.startsWith("+")) {
    // keep as is
  } else if (phone.startsWith("232")) {
    phone = `+${phone}`;
  } else {
    if (phone.startsWith("0")) phone = phone.substring(1);
    phone = `+232${phone}`;
  }
  if (phone.startsWith("+2320") && phone.length === 13) {
    phone = phone.replace("+2320", "+232");
  }
  return /^\+232\d{8}$/.test(phone) ? phone : null;
}

/** "+23276543210" as "+232 76 543 210"; other input is returned unchanged. */
export function displaySlPhone(phone: string): string {
  const m = /^\+232(\d{2})(\d{3})(\d{3})$/.exec(phone);
  return m ? `+232 ${m[1]} ${m[2]} ${m[3]}` : phone;
}
