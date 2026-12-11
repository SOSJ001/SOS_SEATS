<script>
  import { page } from "$app/stores";
  import { PLATFORM_IMAGE } from "$lib/share/meta.js";

  /** @type {string} */
  export let title = "SOS SEATS";
  /** @type {string} */
  export let description = "";
  /** Absolute URL, or a site path. Empty uses the platform image. */
  export let image = "";

  const SITE_NAME = "sosseats.app";

  /**
   * @param {string} origin
   * @param {string} value
   */
  function absoluteUrl(origin, value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    const path = raw.startsWith("/") ? raw : `/${raw}`;
    return `${origin}${path}`;
  }

  $: origin = $page.url.origin;
  $: pageUrl = `${origin}${$page.url.pathname}`;
  $: blurb = String(description || "").replace(/\s+/g, " ").trim();
  $: imageUrl = absoluteUrl(origin, image || PLATFORM_IMAGE);
</script>

<svelte:head>
  <title>{title}</title>
  {#if blurb}
    <meta name="description" content={blurb} />
  {/if}
  <meta property="og:title" content={title} />
  {#if blurb}
    <meta property="og:description" content={blurb} />
  {/if}
  <meta property="og:image" content={imageUrl} />
  <meta property="og:url" content={pageUrl} />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content={SITE_NAME} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={title} />
  {#if blurb}
    <meta name="twitter:description" content={blurb} />
  {/if}
  <meta name="twitter:image" content={imageUrl} />
</svelte:head>
