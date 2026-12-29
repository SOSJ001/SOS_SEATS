<script>
  // @ts-nocheck
  /**
   * Role selector (FR-39 / roadmap 2.5).
   * Mobile HI-FI 261:60; desktop uses shared AuthHeroPanel + AuthPanelShell chrome.
   */
  import { page } from "$app/stores";
  import { authSearchParams, signInHref } from "$lib/auth/postAuthRedirect.js";
  import { DEFAULT_COUNTRY } from "$lib/auth/countries";
  import AuthHeroPanel from "$lib/components/auth/AuthHeroPanel.svelte";
  import AuthPanelShell from "$lib/components/auth/AuthPanelShell.svelte";
  import MobileHeroHeader from "$lib/components/auth/MobileHeroHeader.svelte";
  import RoleCard from "$lib/components/auth/RoleCard.svelte";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { SIGN_IN_SHARE } from "$lib/share/meta.js";

  $: next = $page.url.searchParams.get("next");
  $: attendeeHref = signInHref(next, "attendee");
  $: organizerHref = signInHref(next, "organizer");
  $: staffHref = `/sign-in/staff${authSearchParams({ next })}`;
</script>

<ShareMeta title={SIGN_IN_SHARE.title} description={SIGN_IN_SHARE.description} />

<div class="flex min-h-screen flex-col bg-paper-cream text-ink lg:hidden">
  <MobileHeroHeader country={DEFAULT_COUNTRY} showRegion={false} />
  <div
    class="relative z-20 -mt-5 flex flex-1 flex-col gap-4 rounded-t-[28px] bg-white px-6 pt-7 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] pb-[max(2rem,env(safe-area-inset-bottom))]"
  >
    <div class="flex w-full flex-col items-start gap-2">
      <h1 class="m-0 w-full font-display text-[length:var(--auth-title-size)] font-extrabold leading-[1.1] text-ink">
        Welcome to SOS SEATS
      </h1>
      <p class="m-0 w-full text-sm leading-normal text-ink-secondary">
        Choose how you want to sign in
      </p>
    </div>

    <div class="flex w-full flex-col gap-4">
      <RoleCard
        role="attendee"
        href={attendeeHref}
        title="Attendee"
        description="Buy tickets, claim free events, show entry QR"
      />
      <RoleCard
        role="organizer"
        href={organizerHref}
        title="Organizer"
        description="Create events, sell tickets, manage & withdraw"
      />
      <RoleCard
        role="staff"
        href={staffHref}
        title="Staff"
        description="Scan tickets at the door for assigned events"
      />

      <div class="flex w-full items-center gap-3 overflow-hidden">
        <div class="h-px min-w-0 flex-1 bg-[#e8e3de]"></div>
        <span
          class="shrink-0 text-[11px] font-bold uppercase tracking-[0.5px] text-ink-secondary"
          >OR</span
        >
        <div class="h-px min-w-0 flex-1 bg-[#e8e3de]"></div>
      </div>

      <div class="flex w-full flex-col items-center gap-3 text-center">
        <a
          href="/marketplace"
          class="w-full text-base font-extrabold leading-none text-brand no-underline hover:underline"
        >
          Browse events without signing in
        </a>
        <p class="m-0 w-full text-xs font-normal leading-[1.4] text-ink-muted">
          By signing in, you agree to our
          <a href="/terms" class="font-semibold text-brand hover:underline">Terms</a>
          and
          <a href="/privacy" class="font-semibold text-brand hover:underline"
            >Privacy Policy</a
          >
        </p>
      </div>
    </div>
  </div>
</div>

<!-- Desktop: shared auth chrome (hero + decor via AuthPanelShell) -->
<div
  class="hidden min-h-screen bg-white text-ink lg:flex lg:h-screen lg:h-[100dvh] lg:overflow-hidden"
>
  <AuthHeroPanel />

  <AuthPanelShell panelScroll>
    <div class="flex w-full flex-col items-center gap-[var(--auth-field-gap)] text-center">
      <h1 class="m-0 w-full font-display text-[length:var(--auth-title-size)] font-extrabold leading-[1.1] text-ink">
        Welcome to SOS SEATS
      </h1>
      <p class="m-0 w-full text-sm font-normal text-ink-secondary">
        Choose how you want to sign in
      </p>
    </div>

    <div class="flex w-full flex-col gap-4">
      <RoleCard
        role="attendee"
        href={attendeeHref}
        title="Attendee"
        description="Buy tickets, claim free events, show entry QR"
      />
      <RoleCard
        role="organizer"
        href={organizerHref}
        title="Organizer"
        description="Create events, sell tickets, manage & withdraw"
      />
      <RoleCard
        role="staff"
        href={staffHref}
        title="Staff"
        description="Scan tickets at the door for assigned events"
      />
    </div>

    <div class="flex w-full flex-col items-center gap-3 text-center">
      <div class="flex w-full items-center gap-3">
        <div class="h-px min-w-0 flex-1 bg-paper-border"></div>
        <span
          class="rounded-full bg-white px-2.5 py-1 text-xs font-bold uppercase tracking-[0.02em] text-ink-secondary"
          >or</span
        >
        <div class="h-px min-w-0 flex-1 bg-paper-border"></div>
      </div>

      <a
        href="/marketplace"
        class="w-full text-base font-extrabold leading-none text-brand no-underline hover:underline"
      >
        Browse events without signing in
      </a>

      <p class="m-0 w-full text-center text-xs leading-[1.5] text-ink-muted">
        By signing in, you agree to our
        <a href="/terms" class="font-semibold text-brand hover:underline">Terms</a>
        and
        <a href="/privacy" class="font-semibold text-brand hover:underline">Privacy Policy</a>
      </p>
    </div>
  </AuthPanelShell>
</div>
