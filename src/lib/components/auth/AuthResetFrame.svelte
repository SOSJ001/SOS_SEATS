<script>
  // @ts-nocheck
  /**
   * Responsive auth frame for password reset screens: mobile gradient header
   * (like sign-in HI-FI 4:325) and desktop hero + card (like 55:798), one slot.
   * Slot prop `variant` is "mobile" | "default" for AuthTextField / AuthPrimaryButton.
   */
  import { onMount } from "svelte";
  import AuthHeroPanel from "$lib/components/auth/AuthHeroPanel.svelte";
  import AuthPanelDecor from "$lib/components/auth/AuthPanelDecor.svelte";
  import AuthBackLink from "$lib/components/auth/AuthBackLink.svelte";
  import AuthMobileTopRow from "$lib/components/auth/AuthMobileTopRow.svelte";

  export let title;
  export let subtitle = "";

  let variant = "mobile";

  onMount(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => (variant = mq.matches ? "default" : "mobile");
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  });
</script>

<div
  class="flex min-h-screen flex-col bg-paper-cream text-ink lg:h-[100dvh] lg:flex-row lg:overflow-hidden lg:bg-white"
>
  <AuthHeroPanel />

  <div class="relative flex flex-1 flex-col lg:min-h-0 lg:overflow-hidden">
    <div class="pointer-events-none absolute inset-0 z-0 hidden lg:block">
      <AuthPanelDecor />
    </div>

    <div
      class="relative z-[1] hidden shrink-0 px-[var(--auth-panel-inset)] pt-[var(--auth-panel-inset)] lg:flex"
    >
      <AuthBackLink />
    </div>

    <header
      class="flex w-full flex-col items-start gap-5 bg-gradient-to-b from-brand-soft to-paper-cream p-6 lg:hidden"
    >
      <AuthMobileTopRow />
      <div class="flex w-full flex-col items-start gap-2">
        <h1 class="m-0 text-[28px] font-extrabold leading-none text-ink">{title}</h1>
        {#if subtitle}
          <p class="m-0 text-sm leading-[1.4] text-ink-secondary opacity-85">{subtitle}</p>
        {/if}
      </div>
    </header>

    <div
      class="relative z-[1] flex w-full flex-1 justify-center px-6 pb-10 lg:min-h-0 lg:items-center lg:overflow-hidden lg:px-[var(--auth-panel-inset)] lg:pt-4 lg:pb-[var(--auth-panel-inset)]"
    >
      <div
        class="flex w-full flex-col gap-6 lg:max-h-full lg:max-w-[min(var(--auth-card-max),31.25vw)] lg:gap-[var(--auth-card-gap)] lg:overflow-y-auto lg:overscroll-contain lg:rounded-[var(--auth-card-radius)] lg:bg-white lg:px-[var(--auth-card-pad-x)] lg:py-[var(--auth-card-pad-y)] lg:shadow-[0px_2px_4px_rgba(0,0,0,0.03),0px_12px_14px_rgba(0,0,0,0.06)]"
      >
        <div
          class="hidden w-full flex-col items-center gap-[var(--auth-field-gap)] text-center lg:flex"
        >
          <h1 class="m-0 w-full text-[length:var(--auth-title-size)] font-extrabold text-ink">
            {title}
          </h1>
          {#if subtitle}
            <p class="m-0 w-full text-sm font-normal text-ink-secondary">{subtitle}</p>
          {/if}
        </div>

        <slot {variant} />
      </div>
    </div>
  </div>
</div>
