<script context="module">
  // @ts-nocheck
  const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  /** Normal and flexible widgets are 65px tall, which clips the Privacy and Help line. */
  const UNCLIPPED_HEIGHT = "76px";
  let scriptPromise = null;

  /**
   * Turnstile mounts its iframe in a closed shadow root. Open that root so the
   * page can give the 65px frame enough height for the footer line.
   */
  function allowTurnstileFrameAccess() {
    if (typeof Element === "undefined" || Element.prototype.attachShadow?.__sosOpen) return;
    const original = Element.prototype.attachShadow;
    function attachShadow(init) {
      return original.call(this, { ...init, mode: "open" });
    }
    attachShadow.__sosOpen = true;
    Element.prototype.attachShadow = attachShadow;
  }

  /** Loads the Turnstile script once per page. */
  function loadTurnstile() {
    if (typeof window === "undefined") return Promise.resolve(null);
    allowTurnstileFrameAccess();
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
  let frameObserver = null;
  let fitTimer = null;

  export function reset() {
    token = "";
    if (widgetId !== null && window.turnstile) window.turnstile.reset(widgetId);
  }

  function stopWatchingFrame() {
    if (frameObserver) frameObserver.disconnect();
    frameObserver = null;
    if (fitTimer) clearTimeout(fitTimer);
    fitTimer = null;
  }

  function findFrame() {
    if (!container) return null;
    const host = [...container.querySelectorAll("div")].find((el) => el.shadowRoot);
    return host?.shadowRoot?.querySelector("iframe") || null;
  }

  function unclipFrame(iframe) {
    const styled = parseFloat(iframe.style.height || "0");
    const measured = iframe.getBoundingClientRect().height;
    const height = styled || measured;
    // Compact widgets are 140px tall. Leave those alone.
    if (height >= 140) return;
    if (height <= 65) {
      iframe.style.height = UNCLIPPED_HEIGHT;
      iframe.style.display = "block";
    }
  }

  function watchFrame() {
    stopWatchingFrame();
    const started = Date.now();

    const fit = () => {
      const iframe = findFrame();
      if (!iframe) return false;
      unclipFrame(iframe);
      if (frameObserver) frameObserver.disconnect();
      frameObserver = new MutationObserver(() => unclipFrame(iframe));
      frameObserver.observe(iframe, { attributes: true, attributeFilter: ["style", "height"] });
      const height = iframe.getBoundingClientRect().height;
      return height > 65 || height >= 140;
    };

    const tick = () => {
      if (fit()) return;
      if (Date.now() - started > 8000) return;
      fitTimer = setTimeout(tick, 100);
    };

    if (container) {
      frameObserver = new MutationObserver(() => fit());
      frameObserver.observe(container, { childList: true, subtree: true });
    }
    tick();
  }

  function remove() {
    stopWatchingFrame();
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
      const width = container.clientWidth;
      widgetId = turnstile.render(container, {
        sitekey: siteKey,
        action,
        size: width > 0 && width < 300 ? "compact" : "flexible",
        callback: (t) => (token = t),
        "expired-callback": () => (token = ""),
        "timeout-callback": () => (token = ""),
        "error-callback": () => {
          token = "";
        },
      });
      watchFrame();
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
  <div class="flex w-full min-w-0 flex-col gap-1 overflow-visible">
    <div bind:this={container} class="min-h-[76px] w-full min-w-0 overflow-visible"></div>
    {#if failed}
      <p class="m-0 text-xs text-red-600" role="alert">
        The security check could not load. Check your connection and refresh the page.
      </p>
    {/if}
  </div>
{/if}
