<script>
  // @ts-nocheck
  /** Door staff sign-in (HI-FI 36:1001 mobile, 55:816 desktop; error 1540:6018 / 1540:6068). */
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/stores";
  import { safeNext } from "$lib/auth/postAuthRedirect.js";
  import { DEFAULT_COUNTRY } from "$lib/auth/countries";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import AuthTextField from "$lib/components/auth/AuthTextField.svelte";
  import AuthPrimaryButton from "$lib/components/auth/AuthPrimaryButton.svelte";
  import AuthHeroPanel from "$lib/components/auth/AuthHeroPanel.svelte";
  import AuthPanelShell from "$lib/components/auth/AuthPanelShell.svelte";
  import MobileHeroHeader from "$lib/components/auth/MobileHeroHeader.svelte";
  import AuthChangeRoleLink from "$lib/components/auth/AuthChangeRoleLink.svelte";
  import StaffAuthCallout from "$lib/components/auth/StaffAuthCallout.svelte";
  import TurnstileWidget from "$lib/components/auth/TurnstileWidget.svelte";
  import { turnstileOn, MOBILE_MEDIA, DESKTOP_MEDIA } from "$lib/auth/turnstile.js";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { SIGN_IN_SHARE } from "$lib/share/meta.js";

  let identifier = "";
  let password = "";
  let errorMessage = null;
  let loading = false;
  /** Set by the server after repeated failures on this account. */
  let captchaRequired = false;
  let turnstileToken = "";
  let mobileWidget;
  let desktopWidget;

  $: waitingForCheck = captchaRequired && turnstileOn() && !turnstileToken;

  function resetTurnstile() {
    mobileWidget?.reset();
    desktopWidget?.reset();
  }

  $: next = $page.url.searchParams.get("next");

  async function onSubmit() {
    errorMessage = null;
    loading = true;
    try {
      const res = await fetch("/api/auth/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, turnstileToken }),
      });
      const body = await res.json().catch(() => ({}));
      resetTurnstile();
      if (!res.ok) {
        if (body.captchaRequired) captchaRequired = true;
        errorMessage = body.error || "Sign in failed";
        loading = false;
        return;
      }
      await invalidateAll();
      goto(safeNext(next, "staff"));
    } catch {
      resetTurnstile();
      errorMessage = "Something went wrong. Please try again.";
      loading = false;
    }
  }
</script>

<ShareMeta title={SIGN_IN_SHARE.title} description={SIGN_IN_SHARE.description} />

<div class="flex min-h-screen flex-col bg-paper-cream text-ink lg:hidden">
  <MobileHeroHeader country={DEFAULT_COUNTRY} showRegion={false} />
  <div
    class="relative z-20 -mt-5 flex flex-1 flex-col gap-4 rounded-t-[28px] bg-white px-6 pt-7 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] pb-[max(2rem,env(safe-area-inset-bottom))]"
  >
    <div class="flex w-full flex-col items-start gap-2 text-left">
      <h1 class="m-0 font-display text-[length:var(--auth-title-size)] font-extrabold leading-[1.1] text-ink">
        Staff Sign In
      </h1>
      <p class="m-0 text-sm leading-5 text-ink-secondary">
        Scan assigned events only. Your access is restricted to your organizer's configured events.
      </p>
    </div>

    <form class="flex w-full flex-col gap-[var(--auth-form-gap)]" on:submit|preventDefault={onSubmit}>
      <AuthTextField
        id="staff-sign-in-identifier-mobile"
        label="Email or Phone Number"
        type="text"
        bind:value={identifier}
        placeholder="e.g. staff@freetown.com"
        autocomplete="username"
        showLeadingIcon={true}
        leadingIcon="mail"
      />
      <AuthTextField
        id="staff-sign-in-password-mobile"
        label="Password"
        bind:value={password}
        placeholder="••••••••"
        autocomplete="current-password"
        showLeadingIcon={true}
        leadingIcon="lock"
        showPasswordToggle={true}
      />

      {#if captchaRequired}
        <TurnstileWidget
          bind:this={mobileWidget}
          bind:token={turnstileToken}
          action="staff_login"
          media={MOBILE_MEDIA}
        />
      {/if}

      {#if errorMessage}
        <StaffAuthCallout tone="error">{errorMessage}</StaffAuthCallout>
      {/if}

      <AuthPrimaryButton disabled={loading || waitingForCheck}>
        {#if loading}
          Signing in...
        {:else}
          Sign In
          <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
        {/if}
      </AuthPrimaryButton>

      <StaffAuthCallout tone="help">
        Your organizer set your login. Contact them if you need help.
      </StaffAuthCallout>

      <AuthChangeRoleLink class="font-display" />

      <p class="m-0 text-center text-xs leading-5 text-ink-muted">
        By signing in, you agree to our
        <a href="/terms" class="font-semibold text-brand hover:underline">Terms</a>
        and
        <a href="/privacy" class="font-semibold text-brand hover:underline">Privacy Policy</a>
      </p>
    </form>
  </div>
</div>

<!-- Desktop (HI-FI 55:816) -->
<div class="hidden min-h-screen bg-white text-ink lg:flex lg:h-screen lg:h-[100dvh] lg:overflow-hidden">
  <AuthHeroPanel
    tagline="Scan tickets faster. Manage your assigned events from one place."
    trustLeft="Real-time scanning sync"
    trustRight="Assigned events only"
  />

  <AuthPanelShell bordered panelScroll>
    <div class="flex w-full flex-col items-center gap-2 text-center">
      <div class="flex items-center gap-2">
        <h1 class="m-0 font-display text-[length:var(--auth-title-size)] font-extrabold leading-[1.1] text-ink">
          Staff Sign In
        </h1>
        <span
          class="rounded-md border border-amber-300 bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-700"
          >PORTAL</span
        >
      </div>
      <p class="m-0 w-full text-sm font-normal text-ink-secondary">Scan assigned events only</p>
    </div>

    <form class="flex w-full flex-col gap-[var(--auth-form-gap)]" on:submit|preventDefault={onSubmit}>
      <AuthTextField
        id="staff-sign-in-identifier"
        label="Staff Email or Phone"
        type="text"
        bind:value={identifier}
        placeholder="e.g. staff@freetown.com"
        autocomplete="username"
        showLeadingIcon={true}
        leadingIcon="mail"
      />
      <StaffAuthCallout tone="help">
        Your parent organizer account configured your login credentials. If you forgot your
        password contact them.
      </StaffAuthCallout>
      <AuthTextField
        id="staff-sign-in-password"
        label="Access Password"
        bind:value={password}
        placeholder="••••••••"
        autocomplete="current-password"
        showLeadingIcon={true}
        leadingIcon="lock"
        showPasswordToggle={true}
      />
      {#if captchaRequired}
        <TurnstileWidget
          bind:this={desktopWidget}
          bind:token={turnstileToken}
          action="staff_login"
          media={DESKTOP_MEDIA}
        />
      {/if}
      {#if errorMessage}
        <StaffAuthCallout tone="error">{errorMessage}</StaffAuthCallout>
      {/if}
      <AuthPrimaryButton disabled={loading || waitingForCheck}>
        {#if loading}
          Signing in...
        {:else}
          Sign In
          <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
        {/if}
      </AuthPrimaryButton>
    </form>

    <div class="flex w-full flex-col items-center gap-3 text-center">
      <p class="m-0 w-full text-sm text-ink-secondary">Contact your organizer if you need access</p>
      <AuthChangeRoleLink class="font-display" />
      <p class="m-0 w-full text-[13px] leading-[1.5] text-ink-secondary">
        By signing in, you agree to our
        <a href="/terms" class="font-bold text-brand hover:underline">Terms</a>
        and
        <a href="/privacy" class="font-bold text-brand hover:underline">Privacy Policy</a>
      </p>
    </div>
  </AuthPanelShell>
</div>
