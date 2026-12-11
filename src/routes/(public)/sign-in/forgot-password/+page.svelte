<script>
  // @ts-nocheck
  /**
   * Forgot password: email link (Resend) for email accounts, Telegram code for
   * phone accounts, contact support for everyone else.
   */
  import { onMount } from "svelte";
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/stores";
  import Mail from "lucide-svelte/icons/mail";
  import MailCheck from "lucide-svelte/icons/mail-check";
  import Send from "lucide-svelte/icons/send";
  import LifeBuoy from "lucide-svelte/icons/life-buoy";
  import { authSearchParams, safeNext } from "$lib/auth/postAuthRedirect.js";
  import { LEGAL } from "$lib/legal/legalConfig.js";
  import AuthResetFrame from "$lib/components/auth/AuthResetFrame.svelte";
  import AuthTextField from "$lib/components/auth/AuthTextField.svelte";
  import AuthPrimaryButton from "$lib/components/auth/AuthPrimaryButton.svelte";
  import ResetChannelButton from "$lib/components/auth/ResetChannelButton.svelte";
  import TurnstileWidget from "$lib/components/auth/TurnstileWidget.svelte";
  import { turnstileOn } from "$lib/auth/turnstile.js";

  const TG_STORAGE_KEY = "sos_reset_telegram";
  const TG_TTL_MS = 10 * 60 * 1000;

  /** "identify" | "email-sent" | "telegram" */
  let step = "identify";
  let identifier = "";
  let pendingChannel = null;
  let errorMessage = null;

  let tgToken = "";
  let tgUrl = "";
  let code = "";
  let password = "";
  let confirmPassword = "";
  let confirming = false;
  let turnstileToken = "";
  let resetWidget;

  $: waitingForCheck = turnstileOn() && !turnstileToken;

  $: role = $page.url.searchParams.get("role");
  $: next = $page.url.searchParams.get("next");
  $: authQuery = authSearchParams({ next, role });

  const cardClass =
    "flex w-full flex-col gap-4 rounded-2xl border border-paper-border bg-white p-4 shadow-[0px_2px_4px_rgba(18,4,28,0.03),0px_10px_14px_rgba(18,4,28,0.05)] lg:gap-[var(--auth-form-gap)] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none";

  onMount(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(TG_STORAGE_KEY) || "null");
      if (saved?.token && Date.now() - saved.at < TG_TTL_MS) {
        tgToken = saved.token;
        tgUrl = saved.url || "";
        step = "telegram";
      } else {
        sessionStorage.removeItem(TG_STORAGE_KEY);
      }
    } catch {
      /* storage unavailable */
    }
  });

  function clearTelegram() {
    tgToken = "";
    tgUrl = "";
    code = "";
    password = "";
    confirmPassword = "";
    try {
      sessionStorage.removeItem(TG_STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
  }

  function startOver() {
    clearTelegram();
    errorMessage = null;
    step = "identify";
  }

  async function requestReset(channel) {
    errorMessage = null;
    if (!identifier.trim()) {
      errorMessage = "Enter your username, email or phone number.";
      return;
    }
    pendingChannel = channel;
    try {
      const res = await fetch("/api/auth/reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, channel, turnstileToken }),
      });
      const body = await res.json().catch(() => ({}));
      resetWidget?.reset();
      if (!res.ok) {
        errorMessage = body.error || "Could not start the reset. Please try again.";
        return;
      }
      if (channel === "email") {
        step = "email-sent";
        return;
      }
      tgToken = body.token || "";
      tgUrl = body.telegramUrl || "";
      try {
        sessionStorage.setItem(
          TG_STORAGE_KEY,
          JSON.stringify({ token: tgToken, url: tgUrl, at: Date.now() })
        );
      } catch {
        /* storage unavailable */
      }
      step = "telegram";
    } catch {
      resetWidget?.reset();
      errorMessage = "Something went wrong. Please try again.";
    } finally {
      pendingChannel = null;
    }
  }

  async function confirmTelegram() {
    errorMessage = null;
    if (password !== confirmPassword) {
      errorMessage = "Passwords do not match.";
      return;
    }
    confirming = true;
    try {
      const res = await fetch("/api/auth/reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tgToken, code, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        errorMessage = body.error || "Could not reset your password.";
        confirming = false;
        return;
      }
      clearTelegram();
      await invalidateAll();
      goto(safeNext(next, role));
    } catch {
      errorMessage = "Something went wrong. Please try again.";
      confirming = false;
    }
  }

  $: subtitle =
    step === "identify"
      ? "Enter your username, email or phone number, then choose how to receive your reset."
      : step === "email-sent"
        ? "Check your inbox for the reset link."
        : "Verify your phone number in Telegram, then set a new password.";
</script>

<svelte:head>
  <title>Reset password - SOS SEATS</title>
  <meta name="referrer" content="no-referrer" />
</svelte:head>

<AuthResetFrame title="Reset password" {subtitle} let:variant>
  {#if step === "identify"}
    <div class={cardClass}>
      <AuthTextField
        id="reset-identifier"
        label="Username, email or phone"
        type="text"
        bind:value={identifier}
        placeholder="musa_k, name@domain.com or +232 76…"
        autocomplete="username"
        showLeadingIcon={true}
        leadingIcon="mail"
        {variant}
      />

      <div class="flex w-full flex-col gap-2.5">
        <ResetChannelButton
          icon={Mail}
          title="Email me a link"
          description="For accounts created with an email address."
          loading={pendingChannel === "email"}
          disabled={!!pendingChannel || waitingForCheck}
          on:click={() => requestReset("email")}
        />
        <ResetChannelButton
          icon={Send}
          title="Verify with Telegram"
          description="For phone accounts. Your Telegram must use the same number."
          loading={pendingChannel === "telegram"}
          disabled={!!pendingChannel || waitingForCheck}
          on:click={() => requestReset("telegram")}
        />
      </div>

      <TurnstileWidget
        bind:this={resetWidget}
        bind:token={turnstileToken}
        action="password_reset"
      />

      {#if errorMessage}
        <p class="m-0 text-sm text-red-600" role="alert">{errorMessage}</p>
      {/if}
    </div>
  {:else if step === "email-sent"}
    <div class="{cardClass} items-center text-center">
      <span
        class="flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand"
        aria-hidden="true"
      >
        <MailCheck class="size-6" />
      </span>
      <p class="m-0 text-sm leading-[1.5] text-ink-secondary">
        If an account with an email address matches
        <span class="font-bold text-ink">{identifier.trim()}</span>, we have sent a reset link.
        It is valid for 30 minutes. Check your spam folder if you do not see it.
      </p>
      <button
        type="button"
        class="cursor-pointer border-0 bg-transparent p-0 text-sm font-bold text-brand hover:underline"
        on:click={startOver}
      >
        Try a different account
      </button>
    </div>
  {:else}
    <form class={cardClass} on:submit|preventDefault={confirmTelegram}>
      <ol class="m-0 flex list-none flex-col gap-2 p-0 text-sm leading-[1.45] text-ink-secondary">
        <li><span class="font-bold text-ink">1.</span> Open our bot in Telegram and tap Start.</li>
        <li>
          <span class="font-bold text-ink">2.</span> Share your phone number when asked. It must match
          your SOS SEATS account.
        </li>
        <li><span class="font-bold text-ink">3.</span> Enter the 6-digit code below with your new password.</li>
      </ol>

      {#if tgUrl}
        <a
          href={tgUrl}
          target="_blank"
          rel="noopener noreferrer"
          class="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-brand bg-white text-sm font-bold text-brand no-underline hover:bg-brand-soft"
        >
          <Send class="size-4" aria-hidden="true" />
          Open Telegram
        </a>
      {/if}

      <AuthTextField
        id="reset-code"
        label="6-digit code"
        type="text"
        bind:value={code}
        placeholder="123456"
        autocomplete="one-time-code"
        inputmode="numeric"
        showLeadingIcon={true}
        leadingIcon="lock"
        {variant}
      />
      <AuthTextField
        id="reset-new-password"
        label="New password"
        bind:value={password}
        placeholder="At least 6 characters"
        autocomplete="new-password"
        showLeadingIcon={true}
        leadingIcon="lock"
        showPasswordToggle={true}
        {variant}
      />
      <AuthTextField
        id="reset-confirm-password"
        label="Confirm new password"
        bind:value={confirmPassword}
        placeholder="Repeat your new password"
        autocomplete="new-password"
        showLeadingIcon={true}
        leadingIcon="lock"
        showPasswordToggle={true}
        {variant}
      />

      {#if errorMessage}
        <p class="m-0 text-sm text-red-600" role="alert">{errorMessage}</p>
      {/if}

      <AuthPrimaryButton size={variant} disabled={confirming}>
        {confirming ? "Saving…" : "Reset password"}
      </AuthPrimaryButton>

      <button
        type="button"
        class="cursor-pointer self-center border-0 bg-transparent p-0 text-sm font-bold text-brand hover:underline"
        on:click={startOver}
      >
        Start over
      </button>
    </form>
  {/if}

  <div class="flex w-full flex-col items-center gap-3 text-center">
    <a
      href="mailto:{LEGAL.contactEmail}?subject={encodeURIComponent('Password reset help')}"
      class="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-brand"
    >
      <LifeBuoy class="size-4" aria-hidden="true" />
      Can't use either? Contact support
    </a>
    <p class="m-0 text-sm text-ink-secondary">
      Remembered it?
      <a href="/sign-in{authQuery}" class="font-bold text-brand hover:underline">Back to sign in</a>
    </p>
  </div>
</AuthResetFrame>
