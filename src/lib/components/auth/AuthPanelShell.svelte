<script>
  // @ts-nocheck
  /**
   * Desktop AuthPanel chrome: centered card, panel fixed, card body scrolls.
   * Density: min panel inset --auth-panel-inset; card uses --auth-* tokens.
   */
  import AuthPanelDecor from "$lib/components/auth/AuthPanelDecor.svelte";
  import AuthBackLink from "$lib/components/auth/AuthBackLink.svelte";

  /** Match Figma AuthCard border (sign-up); sign-in omits it. */
  export let bordered = false;
  /** Desktop auth pages scroll the panel and keep the card intact. */
  export let panelScroll = false;
</script>

<div
  class="relative flex-1 min-h-screen bg-white lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:overflow-hidden"
>
  <div class="pointer-events-none absolute inset-0 z-0 hidden lg:block">
    <AuthPanelDecor />
  </div>

  <div
    class="relative z-[1] flex shrink-0 px-[var(--auth-panel-inset)] pt-[var(--auth-panel-inset)]"
  >
    <AuthBackLink />
  </div>

  <div
    class="relative z-[1] flex min-h-full w-full items-center justify-center px-6 py-8 lg:min-h-0 lg:flex-1 lg:px-[var(--auth-panel-inset)] lg:pt-4 lg:pb-[var(--auth-panel-inset)] {panelScroll
      ? 'lg:flex-col lg:justify-start lg:overflow-y-auto lg:overscroll-contain'
      : 'lg:overflow-hidden'}"
  >
    <div
      class="flex w-full max-w-[var(--auth-card-max)] flex-col bg-white lg:max-w-[min(var(--auth-card-max),31.25vw)] lg:rounded-[var(--auth-card-radius)] lg:shadow-[0px_2px_4px_rgba(0,0,0,0.03),0px_12px_14px_rgba(0,0,0,0.06)] {panelScroll
        ? 'lg:my-auto'
        : 'overflow-hidden lg:max-h-full lg:min-h-0'} {bordered ? 'lg:border lg:border-paper-border' : ''}"
    >
      <div
        class="flex min-h-0 w-full flex-col gap-[var(--auth-card-gap)] px-5 py-6 lg:px-[var(--auth-card-pad-x)] lg:py-[var(--auth-card-pad-y)] {panelScroll
          ? ''
          : 'lg:overflow-y-auto lg:overscroll-contain'}"
      >
        <slot />
      </div>
    </div>
  </div>
</div>
