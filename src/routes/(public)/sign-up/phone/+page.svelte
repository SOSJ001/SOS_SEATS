<script>
  // @ts-nocheck
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/stores";
  import AuthTextField from "$lib/components/auth/AuthTextField.svelte";
  import AuthPhoneField from "$lib/components/auth/AuthPhoneField.svelte";
  import AuthPrimaryButton from "$lib/components/auth/AuthPrimaryButton.svelte";
  import AuthHeroPanel from "$lib/components/auth/AuthHeroPanel.svelte";
  import AuthPanelShell from "$lib/components/auth/AuthPanelShell.svelte";
  import AuthMobileTopRow from "$lib/components/auth/AuthMobileTopRow.svelte";
  import { authSearchParams, safeNext } from "$lib/auth/postAuthRedirect.js";
  import { countryByCode, DEFAULT_COUNTRY } from "$lib/auth/countries";
  import LegalConsentNote from "$lib/components/legal/LegalConsentNote.svelte";
  import TurnstileWidget from "$lib/components/auth/TurnstileWidget.svelte";
  import { turnstileOn, MOBILE_MEDIA, DESKTOP_MEDIA } from "$lib/auth/turnstile.js";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { SIGN_UP_SHARE } from "$lib/share/meta.js";

  let userName = "";
  let phone = "";
  let password = "";
  let country = countryByCode($page.url.searchParams.get("country")) || DEFAULT_COUNTRY;
  let dialOpen = false;
  let errorMessage = null;
  let loading = false;
  let turnstileToken = "";
  let mobileWidget;
  let desktopWidget;

  $: waitingForCheck = turnstileOn() && !turnstileToken;

  function resetTurnstile() {
    mobileWidget?.reset();
    desktopWidget?.reset();
  }

  $: role = $page.url.searchParams.get("role");
  $: next = $page.url.searchParams.get("next");
  $: authQuery = authSearchParams({ next, role });

  async function onSubmit() {
    errorMessage = null;
    loading = true;
    try {
      const res = await fetch("/api/auth/phone/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password, userName, dial: country.dial, turnstileToken }),
      });
      const body = await res.json().catch(() => ({}));
      resetTurnstile();
      if (!res.ok) {
        errorMessage = body.error || "Could not create account";
        loading = false;
        return;
      }
      await invalidateAll();
      goto(safeNext(next, role));
    } catch {
      resetTurnstile();
      errorMessage = "Something went wrong. Please try again.";
      loading = false;
    }
  }
</script>

<ShareMeta title={SIGN_UP_SHARE.title} description={SIGN_UP_SHARE.description} />

<!-- Mobile phone sign-up (HI-FI 1049:1974) -->
<div class="flex min-h-screen flex-col bg-paper-cream text-ink lg:hidden">
  <header
    class="flex w-full flex-col items-start gap-5 bg-gradient-to-b from-brand-soft to-paper-cream p-6"
  >
    <AuthMobileTopRow />
    <div class="flex w-full flex-col items-start gap-2">
      <h1 class="m-0 text-[28px] font-extrabold leading-none text-ink">
        Create Phone Account
      </h1>
      <p class="m-0 text-sm leading-[1.4] text-ink-secondary opacity-85">
        Username, phone, and password for paid mobile money tickets.
      </p>
    </div>
  </header>

  <form
    class="flex w-full flex-col gap-6 px-6 pb-10"
    on:submit|preventDefault={onSubmit}
  >
    <div
      class="flex w-full flex-col gap-4 rounded-2xl border border-paper-border bg-white p-4 shadow-[0px_2px_4px_rgba(18,4,28,0.03),0px_10px_14px_rgba(18,4,28,0.05)]"
    >
      <AuthTextField
        id="phone-sign-up-username-mobile"
        label="Username"
        bind:value={userName}
        placeholder="e.g. musa_k"
        autocomplete="username"
        variant="mobile"
      />
      <AuthPhoneField
        id="phone-sign-up-phone-mobile"
        bind:value={phone}
        label="Phone number"
        placeholder={country.placeholder}
        {country}
        open={dialOpen}
        variant="mobile"
        on:toggle={() => (dialOpen = !dialOpen)}
        on:close={() => (dialOpen = false)}
        on:select={(event) => {
          country = event.detail;
          dialOpen = false;
        }}
      />
      <AuthTextField
        id="phone-sign-up-password-mobile"
        label="Password"
        bind:value={password}
        placeholder="••••••••"
        autocomplete="new-password"
        showPasswordToggle={true}
        variant="mobile"
      />
      <TurnstileWidget
        bind:this={mobileWidget}
        bind:token={turnstileToken}
        action="signup"
        media={MOBILE_MEDIA}
      />
      {#if errorMessage}
        <p class="m-0 text-sm text-red-600" role="alert">{errorMessage}</p>
      {/if}
    </div>

    <LegalConsentNote action="creating an account" tone="text-ink-muted" class="w-full text-center" />

    <div class="flex w-full flex-col items-start gap-4">
      <AuthPrimaryButton size="mobile" disabled={loading || waitingForCheck}>
        {loading ? "Creating account…" : "Create Account"}
      </AuthPrimaryButton>

      <p class="m-0 w-full text-center text-sm text-ink-muted">
        Already have a phone account?
        <a
          href="/sign-in/phone{authQuery}"
          class="font-extrabold text-brand hover:underline">Sign In</a
        >
      </p>
      <p class="m-0 w-full text-center text-sm text-ink-muted">
        Prefer email?
        <a
          href="/sign-up{authQuery}"
          class="font-extrabold text-brand hover:underline">Use email instead</a
        >
      </p>
    </div>
  </form>
</div>

<!-- Desktop phone sign-up (HI-FI 1050:1974) -->
<div
  class="hidden min-h-screen bg-white text-ink lg:flex lg:h-screen lg:h-[100dvh] lg:overflow-hidden"
>
  <AuthHeroPanel />

  <AuthPanelShell bordered>
    <div
      class="flex w-full flex-col items-center gap-[var(--auth-field-gap)] text-center"
    >
      <h1
        class="m-0 w-full text-[length:var(--auth-title-size)] font-extrabold text-ink"
      >
        Create Phone Account
      </h1>
      <p class="m-0 w-full text-sm font-normal text-ink-secondary">
        Username, phone, and password for paid mobile money tickets.
      </p>
    </div>

    <form
      class="flex w-full flex-col gap-[var(--auth-form-gap)]"
      on:submit|preventDefault={onSubmit}
    >
      <AuthTextField
        id="phone-sign-up-username"
        label="Username"
        bind:value={userName}
        placeholder="e.g. musa_k"
        autocomplete="username"
      />
      <AuthPhoneField
        id="phone-sign-up-phone"
        bind:value={phone}
        label="Phone number"
        placeholder={country.placeholder}
        {country}
        open={dialOpen}
        showLeadingIcon={true}
        on:toggle={() => (dialOpen = !dialOpen)}
        on:close={() => (dialOpen = false)}
        on:select={(event) => {
          country = event.detail;
          dialOpen = false;
        }}
      />
      <AuthTextField
        id="phone-sign-up-password"
        label="Password"
        bind:value={password}
        placeholder="••••••••"
        autocomplete="new-password"
        showLeadingIcon={true}
        leadingIcon="lock"
        showPasswordToggle={true}
      />

      <TurnstileWidget
        bind:this={desktopWidget}
        bind:token={turnstileToken}
        action="signup"
        media={DESKTOP_MEDIA}
      />

      {#if errorMessage}
        <p class="m-0 text-sm text-red-600" role="alert">{errorMessage}</p>
      {/if}

      <AuthPrimaryButton disabled={loading || waitingForCheck}>
        {loading ? "Creating account…" : "Create Account"}
      </AuthPrimaryButton>
    </form>

    <div class="flex w-full flex-col items-center gap-3 text-center">
      <LegalConsentNote action="creating an account" tone="text-ink-muted" class="w-full text-center" />

      <p class="m-0 w-full text-center text-sm text-ink-muted">
        Already have a phone account?
        <a
          href="/sign-in/phone{authQuery}"
          class="font-bold text-brand hover:underline">Sign In</a
        >
      </p>
      <p class="m-0 w-full text-center text-sm text-ink-muted">
        Prefer email?
        <a
          href="/sign-up{authQuery}"
          class="font-bold text-brand hover:underline">Use email instead</a
        >
      </p>
    </div>
  </AuthPanelShell>
</div>
