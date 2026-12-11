<script>
  // @ts-nocheck
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/stores";
  import AuthTextField from "$lib/components/auth/AuthTextField.svelte";
  import AuthPrimaryButton from "$lib/components/auth/AuthPrimaryButton.svelte";
  import AuthHeroPanel from "$lib/components/auth/AuthHeroPanel.svelte";
  import AuthPanelShell from "$lib/components/auth/AuthPanelShell.svelte";
  import AuthMobileTopRow from "$lib/components/auth/AuthMobileTopRow.svelte";
  import { authSearchParams, safeNext } from "$lib/auth/postAuthRedirect.js";
  import LegalConsentNote from "$lib/components/legal/LegalConsentNote.svelte";
  import TurnstileWidget from "$lib/components/auth/TurnstileWidget.svelte";
  import { turnstileOn, MOBILE_MEDIA, DESKTOP_MEDIA } from "$lib/auth/turnstile.js";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { SIGN_UP_SHARE } from "$lib/share/meta.js";

  let userName = "";
  let email = "";
  let password = "";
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
  $: showPhoneSwitch = role !== "organizer" && role !== "staff";

  async function onSubmit() {
    errorMessage = null;
    loading = true;
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, userName, turnstileToken }),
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

<!-- Mobile Sign Up (HI-FI 947:1932) -->
<div class="flex min-h-screen flex-col bg-paper-cream text-ink lg:hidden">
  <header
    class="flex w-full flex-col items-start gap-5 bg-gradient-to-b from-brand-soft to-paper-cream p-6"
  >
    <AuthMobileTopRow />
    <div class="flex w-full flex-col items-start gap-2">
      <h1 class="m-0 text-[28px] font-extrabold leading-none text-ink">Sign Up</h1>
      <p class="m-0 text-sm leading-[1.4] text-ink-secondary opacity-85">
        Create an account with username, email, and password to buy tickets and manage events.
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
        id="sign-up-username-mobile"
        label="Username"
        bind:value={userName}
        placeholder="e.g. musa_k"
        autocomplete="username"
        variant="mobile"
      />
      <AuthTextField
        id="sign-up-email-mobile"
        label="Email Address"
        type="email"
        bind:value={email}
        placeholder="name@domain.com"
        autocomplete="email"
        variant="mobile"
      />
      <AuthTextField
        id="sign-up-password-mobile"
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

    <div class="flex w-full flex-col items-start gap-4">
      <AuthPrimaryButton size="mobile" disabled={loading || waitingForCheck}>
        {loading ? "Creating account…" : "Create Account"}
      </AuthPrimaryButton>

      <p class="m-0 w-full text-center text-sm text-ink-secondary">
        Already have an account?
        <a href="/sign-in/email{authQuery}" class="font-extrabold text-brand hover:underline"
          >Sign In</a
        >
      </p>
      {#if showPhoneSwitch}
        <p class="m-0 w-full text-center text-sm text-ink-secondary">
          Prefer phone?
          <a href="/sign-up/phone{authQuery}" class="font-extrabold text-brand hover:underline"
            >Use phone instead</a
          >
        </p>
      {/if}
    </div>

    <LegalConsentNote action="creating an account" tone="text-ink-muted" class="w-full text-center" />
  </form>
</div>

<!-- Desktop AuthFrame -->
<div class="hidden min-h-screen bg-white text-ink lg:flex lg:h-screen lg:h-[100dvh] lg:overflow-hidden">
  <AuthHeroPanel />

  <AuthPanelShell bordered>
    <div class="flex w-full flex-col items-center gap-[var(--auth-field-gap)] text-center">
      <h1 class="m-0 w-full text-[length:var(--auth-title-size)] font-extrabold text-ink">Create your account</h1>
      <p class="m-0 w-full text-sm font-normal text-ink-secondary">
        Create an account with username, email, and password to buy tickets and manage events.
      </p>
    </div>

    <form class="flex w-full flex-col gap-[var(--auth-form-gap)]" on:submit|preventDefault={onSubmit}>
      <AuthTextField
        id="sign-up-username"
        label="Username"
        bind:value={userName}
        placeholder="e.g. musa_k"
        autocomplete="username"
      />
      <AuthTextField
        id="sign-up-email"
        label="Email Address"
        type="email"
        bind:value={email}
        placeholder="name@domain.com"
        autocomplete="email"
        showLeadingIcon={true}
        leadingIcon="mail"
      />
      <AuthTextField
        id="sign-up-password"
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
      <p class="m-0 w-full text-sm text-ink-secondary">
        Already have an account?
        <a href="/sign-in/email{authQuery}" class="font-bold text-brand hover:underline">Sign In</a>
      </p>
      {#if showPhoneSwitch}
        <p class="m-0 w-full text-sm text-ink-secondary">
          Prefer phone?
          <a href="/sign-up/phone{authQuery}" class="font-bold text-brand hover:underline"
            >Use phone instead</a
          >
        </p>
      {/if}
      <LegalConsentNote action="creating an account" tone="text-ink-muted" class="w-full text-center" />
    </div>
  </AuthPanelShell>
</div>
