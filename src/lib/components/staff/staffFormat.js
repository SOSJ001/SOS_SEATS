/** Door staff (roadmap 7.3) display and input helpers. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * "+232 •• ••• 456" from "+23276123456". Anything else is returned as is.
 * @param {string | null | undefined} phone
 */
export function maskStaffPhone(phone) {
  const value = String(phone || "");
  if (!/^\+232\d{8}$/.test(value)) return value;
  return `+232 •• ••• ${value.slice(-3)}`;
}

/**
 * "Oct 2, 2026" in Freetown time.
 * @param {string | null | undefined} iso
 */
export function formatAddedDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Freetown",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

/**
 * Same rule as the server: "@" means an email, anything else must be a
 * Sierra Leone number with 8 digits after +232 (a leading 0 is allowed).
 * @param {string | null | undefined} value
 */
export function checkStaffContact(value) {
  const raw = String(value || "").trim();
  if (!raw) return false;
  if (raw.includes("@")) return EMAIL_RE.test(raw);

  let digits = raw.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("232")) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return /^\d{8}$/.test(digits);
}

/**
 * Staff contact as shown on cards: email, or masked phone.
 * @param {{ type: string, contact: string }} staff
 */
export function staffContactLabel(staff) {
  return staff.type === "phone" ? maskStaffPhone(staff.contact) : staff.contact;
}

const ROSTER_DIALS = [
  { dial: "+234", digits: 10 },
  { dial: "+233", digits: 9 },
  { dial: "+232", digits: 8 },
  { dial: "+44", digits: 10 },
];

/**
 * "+232 •••••• 326" from "+23276123326". Unknown numbers are returned as is.
 * @param {string | null | undefined} phone
 */
export function maskRosterPhone(phone) {
  const value = String(phone || "");
  const match = ROSTER_DIALS.find(
    (country) => value.startsWith(country.dial) && value.length === country.dial.length + country.digits
  );
  if (!match) return value;
  const national = value.slice(match.dial.length);
  const hidden = national.slice(0, -3);
  return `${match.dial} ${"•".repeat(hidden.length)} ${national.slice(-3)}`;
}

/**
 * "sc••••@domain.com". The first two letters stay visible.
 * @param {string | null | undefined} email
 */
export function maskRosterEmail(email) {
  const value = String(email || "");
  const at = value.indexOf("@");
  if (at <= 0) return value;
  const local = value.slice(0, at);
  const shown = local.slice(0, 2);
  const hidden = Math.max(local.length - shown.length, 4);
  return `${shown}${"•".repeat(hidden)}${value.slice(at)}`;
}

/**
 * Masked roster login. Does not change the signed-in staff name.
 * @param {{ type: string, contact: string }} staff
 */
export function maskRosterLogin(staff) {
  return staff.type === "phone" ? maskRosterPhone(staff.contact) : maskRosterEmail(staff.contact);
}

/**
 * Clipboard text for a scanner login. Password is included only when the caller still has it.
 * @param {{ contact: string, label?: string | null, events?: { name: string }[] }} staff
 * @param {string} [password]
 */
export function staffShareText(staff, password) {
  const lines = ["SOS SEATS scanner login", `Login: ${staff.contact}`];
  if (staff.label) lines.push(`Gate: ${staff.label}`);
  if (password) lines.push(`Password: ${password}`);
  const names = (staff.events || []).map((event) => event.name).filter(Boolean);
  if (names.length) lines.push(`Events: ${names.join(", ")}`);
  lines.push("Sign in at SOS SEATS, choose Staff, then scan your assigned events.");
  return lines.join("\n");
}
