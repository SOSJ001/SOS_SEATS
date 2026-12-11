<script context="module">
  // @ts-nocheck
  const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  let scriptPromise = null;

  /** Loads the Turnstile script once per page. */
  function loadTurnstile() {
    if (typeof window === "undefined") return Promise.resolve(null);
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!scriptPromise) {
      scriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve(window.turnstile);
        script.onerror = () => {
          scriptPromise = null;
          reject(new Error("Turnstile failed to load"));
        };
        document.head.appendChild(script);
      });
    }
    return scriptPromise;
  }
</script>

<script>
  // @ts-nocheck
  /**
   * Cloudflare Turnstile widget (explicit render). Renders only when
   * PUBLIC_TURNSTILE_SITE_KEY is set and, if `media` is given, only while that
   * media query matches (pages with separate mobile and desktop forms).
   * Tokens are single-use: call reset() after every request.
   */
  import { onDestroy, onMount } from "svelte";
  import { env } from "$env/dynamic/public";

  /** "signup" | "login" | "staff_login" | "password_reset" */
  export let action;
  /** Bound token; "" until solved, cleared on expiry or error. */
  export let token = "";
  /** Optional media query, e.g. "(min-width: 1024px)". */
  export let media = "";

  const siteKey = env.PUBLIC_TURNSTILE_SITE_KEY || "";

  let container;
  let widgetId = null;
  let active = !media;
  let failed = false;

  export function reset() {
    token = "";
    if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId);
  }

  function remove() {
    if (widgetId !== null && window.turnstile) window.turnstile.remove(widgetId);
    widgetId = null;
    token = "";
  }

  async function render() {
    if (!siteKey || !container || widgetId !== null) return;
    try {
      const turnstile = await loadTurnstile();
      if (!turnstile || !container || widgetId !== null) return;
      failed = false;
      widgetId = turnstile.render(container, {
        sitekey: siteKey,
        action,
        callback: (t) => (token = t),
        "expired-callback": () => (token = ""),
        "timeout-callback": () => (token = ""),
        "error-callback": () => {
          token = "";
        },
      });
    } catch {
      failed = true;
    }
  }

  onMount(() => {
    if (!media) {
      render();
      return;
    }
    const mq = window.matchMedia(media);
    const sync = () => {
      active = mq.matches;
      if (!active) remove();
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  });

  $: if (active && container) render();

  onDestroy(() => {
    if (typeof window !== "undefined") remove();
  });
</script>

{#if siteKey && active}
  <div class="flex w-full flex-col items-center gap-1">
    <div bind:this={container} class="min-h-[65px]"></div>
    {#if failed}
      <p class="m-0 text-xs text-red-600" role="alert">
        The security check could not load. Check your connection and refresh the page.
      </p>
    {/if}
  </div>
{/if}
