import { env } from "$env/dynamic/public";

/** True when the Turnstile widget is configured for this deployment. */
export function turnstileOn() {
  return !!env.PUBLIC_TURNSTILE_SITE_KEY;
}

export const MOBILE_MEDIA = "(max-width: 1023px)";
export const DESKTOP_MEDIA = "(min-width: 1024px)";
