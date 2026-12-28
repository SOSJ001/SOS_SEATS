/** Copy and text helpers for public link previews. */

export const PLATFORM_IMAGE = "/hifi/hero.png";

export const PLATFORM_SHARE = {
  title: "SOS SEATS",
  description:
    "Buy tickets for events in Sierra Leone. Pay with Orange Money or Afrimoney.",
};

export const SIGN_IN_SHARE = {
  title: "Sign in",
  description:
    "Sign in to buy tickets, claim free events, or manage your events.",
};

export const SIGN_UP_SHARE = {
  title: "Sign up",
  description: "Create a SOS SEATS account with your email or phone.",
};

export const STEP_SHARE = {
  checkout: {
    title: "Checkout",
    description: "Pay for your tickets on SOS SEATS.",
  },
  claim: {
    title: "Claim",
    description: "Claim your free ticket on SOS SEATS.",
  },
  paymentConfirmed: {
    title: "Payment confirmed",
    description: "Your SOS SEATS payment is confirmed.",
  },
  ticketClaimed: {
    title: "Ticket claimed",
    description: "Your SOS SEATS ticket is claimed.",
  },
  continueCheckout: {
    title: "Continue checkout",
    description: "Continue as a guest, or sign in or create an account on SOS SEATS.",
  },
  continueClaim: {
    title: "Continue claim",
    description: "Sign in or create an account to continue on SOS SEATS.",
  },
};

/**
 * One short line for a share card. Prefer the description, then the fallback.
 * @param {string | null | undefined} description
 * @param {string} [fallback]
 */
export function shareBlurb(description, fallback = "") {
  const clean = String(description || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const text = clean || String(fallback || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= 160) return text;
  return `${text.slice(0, 157).trimEnd()}...`;
}
