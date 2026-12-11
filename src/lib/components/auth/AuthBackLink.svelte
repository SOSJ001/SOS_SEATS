<script>
  // @ts-nocheck
  /** Exit link for auth pages: back to the event in `next`, else home. */
  import { page } from "$app/stores";
  import ArrowLeft from "lucide-svelte/icons/arrow-left";
  import { authExitTarget } from "$lib/auth/postAuthRedirect.js";

  /** `"default"` on a light page, `"light"` over the hero photo. */
  export let tone = "default";

  $: target = authExitTarget($page.url.searchParams.get("next"));
  $: light = tone === "light";
</script>

<a
  href={target.href}
  class="inline-flex items-center gap-1.5 text-[13px] no-underline {light
    ? 'text-white/90 hover:text-white'
    : 'text-ink-secondary hover:text-ink'}"
>
  <ArrowLeft size={16} aria-hidden="true" />
  {target.label}
</a>
