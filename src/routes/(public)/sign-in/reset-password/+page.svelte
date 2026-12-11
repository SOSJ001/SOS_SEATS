<script>
  // @ts-nocheck
  /** Set a new password from an emailed reset link (?token=...). */
  import { onMount } from "svelte";
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/stores";
  import LifeBuoy from "lucide-svelte/icons/life-buoy";
  import { safeNext } from "$lib/auth/postAuthRedirect.js";
  import { LEGAL } from "$lib/legal/legalConfig.js";
  import AuthResetFrame from "$lib/components/auth/AuthResetFrame.svelte";
  import AuthTextField from "$lib/components/auth/AuthTextField.svelte";
  import AuthPrimaryButton from "$lib/components/auth/AuthPrimaryButton.svelte";

  let password = "";
  let confirmPassword = "";
  let errorMessage = null;
  let loading = false;

  // Read once, then drop it from the address bar and history.
  const token = $page.url.searchParams.get("token") || "";

  onMount(() => {
    if (!token) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  });

  const cardClass =
    "flex w-full flex-col gap-4 rounded-2xl border border-paper-border bg-white p-4 shadow-[0px_2px_4px_rgba(18,4,28,0.03),0px_10px_14px_rgba(18,4,28,0.05)] lg:gap-[var(--auth-form-gap)] lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none";

  async function onSubmit() {
    errorMessage = null;
    if (password !== confirmPassword) {
      errorMessage = "Passwords do not match.";
      return;
    }
    loading = true;
    try {
      const res = await fetch("/api/auth/reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        errorMessage = body.error || "Could not reset your password.";
        loading = false;
        return;
      }
      await invalidateAll();
      goto(safeNext(null, null));
    } catch {
      errorMessage = "Something went wrong. Please try again.";
      loading = false;
    }
  }
</script>

<svelte:head>
  <title>Set a new password - SOS SEATS</title>
  <meta name="referrer" content="no-referrer" />
</svelte:head>

<AuthResetFrame
  title="Set a new password"
  subtitle={token ? "Choose a new password for your account." : ""}
  let:variant
>
  {#if token}
    <form class={cardClass} on:submit|preventDefault={onSubmit}>
      <AuthTextField
        id="reset-link-password"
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
        id="reset-link-confirm"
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

      <AuthPrimaryButton size={variant} disabled={loading}>
        {loading ? "Saving…" : "Save new password"}
      </AuthPrimaryButton>
    </form>
  {:else}
    <div class="{cardClass} text-center">
      <p class="m-0 text-sm leading-[1.5] text-ink-secondary">
        This reset link is missing or incomplete. Request a new one to continue.
      </p>
      <a
        href="/sign-in/forgot-password"
        class="flex h-11 w-full items-center justify-center rounded-[10px] bg-brand text-sm font-bold text-white no-underline hover:brightness-105"
      >
        Request a new link
      </a>
    </div>
  {/if}

  <div class="flex w-full flex-col items-center gap-3 text-center">
    {#if token && errorMessage}
      <a href="/sign-in/forgot-password" class="text-sm font-bold text-brand hover:underline">
        Request a new link
      </a>
    {/if}
    <a
      href="mailto:{LEGAL.contactEmail}?subject={encodeURIComponent('Password reset help')}"
      class="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-secondary hover:text-brand"
    >
      <LifeBuoy class="size-4" aria-hidden="true" />
      Need help? Contact support
    </a>
  </div>
</AuthResetFrame>
