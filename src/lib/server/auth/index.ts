/**
 * Rebuild server domain: auth (roadmap 1.2 / 2.1).
 * Owns: session resolve, anon password grant, cookie helpers.
 * Do not import from client components.
 */
export {
  resolveSession,
  resolveBearerSession,
  type ResolvedSession,
} from "./session";
export { resolveLinkedIdentity } from "./linkedIdentity";
export { getAnonSupabase } from "./anon";
export { loginWithPassword, signUpWithPassword, AUTH_SERVICE_UNREACHABLE } from "./password";
export {
  normalizeSlPhone,
  normalizeAuthPhone,
  toSyntheticEmail,
  isPhoneSyntheticEmail,
  loginWithPhone,
  signUpWithPhone,
  PHONE_SYNTHETIC_DOMAIN,
} from "./phone";
export {
  STAFF_SYNTHETIC_DOMAIN,
  staffAuthEmail,
  isStaffSyntheticEmail,
} from "./staff";
export {
  normalizeUsername,
  isUsernameTaken,
  provisionAuthUsername,
  ensureAuthUsernameProvisioned,
  resolveLoginEmail,
  resolvePhoneLoginEmail,
  getRegistryUsername,
  withRegistryUserName,
} from "./username";
export {
  setUserSessionCookie,
  readUserSessionCookie,
  clearUserSessionCookie,
  cookieOptions,
} from "./cookies";
export { safeNextPath } from "./safeNext";
export {
  readGuestCheckoutId,
  ensureGuestCheckoutId,
  checkoutBuyerId,
} from "./guestCheckout";
export {
  RESET_MIN_PASSWORD,
  sha256,
  resetIdentifierKey,
  resolveResetTarget,
  pruneResetTokens,
  isResetRateLimited,
  resetEmailAllowed,
  createResetToken,
  confirmPasswordReset,
  handleTelegramStart,
  handleTelegramContact,
  type ResetChannel,
} from "./passwordReset";
