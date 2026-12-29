<script>
  // @ts-nocheck
  /**
   * Password reset frame. Mobile uses the sign-in photo header and white sheet.
   * Desktop keeps the existing hero and card. Slot prop `variant` stays "default".
   */
  import { DEFAULT_COUNTRY } from "$lib/auth/countries";
  import AuthHeroPanel from "$lib/components/auth/AuthHeroPanel.svelte";
  import AuthPanelDecor from "$lib/components/auth/AuthPanelDecor.svelte";
  import AuthBackLink from "$lib/components/auth/AuthBackLink.svelte";
  import MobileHeroHeader from "$lib/components/auth/MobileHeroHeader.svelte";

  export let title;
  export let subtitle = "";

  const variant = "default";
</script>

<div
  class="flex min-h-screen flex-col bg-paper-cream text-ink lg:h-[100dvh] lg:flex-row lg:overflow-hidden lg:bg-white"
>
  <div class="lg:hidden">
    <MobileHeroHeader country={DEFAULT_COUNTRY} showRegion={false} />
  </div>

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

    <div
      class="relative z-20 -mt-5 flex w-full flex-1 flex-col rounded-t-[28px] bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.12)] lg:z-[1] lg:mt-0 lg:min-h-0 lg:rounded-none lg:bg-transparent lg:shadow-none"
    >
      <div
        class="relative z-[1] flex w-full flex-1 justify-center px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-7 lg:min-h-0 lg:flex-col lg:items-center lg:justify-start lg:overflow-y-auto lg:overscroll-contain lg:px-[var(--auth-panel-inset)] lg:pb-[var(--auth-panel-inset)] lg:pt-4"
      >
        <div
          class="flex w-full flex-col gap-4 lg:my-auto lg:max-w-[min(var(--auth-card-max),31.25vw)] lg:gap-[var(--auth-card-gap)] lg:rounded-[var(--auth-card-radius)] lg:bg-white lg:px-[var(--auth-card-pad-x)] lg:py-[var(--auth-card-pad-y)] lg:shadow-[0px_2px_4px_rgba(0,0,0,0.03),0px_12px_14px_rgba(0,0,0,0.06)]"
        >
          <div class="flex w-full flex-col items-center gap-2 text-center lg:hidden">
            <h1
              class="m-0 font-display text-[length:var(--auth-title-size)] font-extrabold leading-[1.1] text-ink"
            >
              {title}
            </h1>
            {#if subtitle}
              <p class="m-0 text-sm leading-5 text-ink-secondary">{subtitle}</p>
            {/if}
          </div>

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
</div>
