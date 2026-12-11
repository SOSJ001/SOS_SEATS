<script>
  // @ts-nocheck
  /** Shared email and phone sign-up form. The page supplies the white surface. */
  import { createEventDispatcher } from "svelte";
  import { fly } from "svelte/transition";
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/stores";
  import { authSearchParams, safeNext } from "$lib/auth/postAuthRedirect.js";
  import { turnstileOn } from "$lib/auth/turnstile.js";
  import AuthTextField from "$lib/components/auth/AuthTextField.svelte";
  import AuthPrimaryButton from "$lib/components/auth/AuthPrimaryButton.svelte";
  import RegionSelector from "$lib/components/auth/RegionSelector.svelte";
  import TurnstileWidget from "$lib/components/auth/TurnstileWidget.svelte";
  import LegalConsentNote from "$lib/components/legal/LegalConsentNote.svelte";
  import Mail from "lucide-svelte/icons/mail";
  import Phone from "lucide-svelte/icons/phone";
  import ArrowRight from "lucide-svelte/icons/arrow-right";

  /** @type {"email" | "phone"} */
  export let method = "email";
  export let country;
  export let dialOpen = false;
  /** Keeps the mobile and desktop copies from sharing one id. */
  export let idPrefix = "sign-up";
  /** Media query so only the visible copy mounts Turnstile. */
  export let media = "";

  const dispatch = createEventDispatcher();

  let active = method;
  let userName = "";
  let email = "";
  let phone = "";
  let password = "";
  let errorMessage = null;
  let loading = false;
  let turnstileToken = "";
  let widget;

  $: waitingForCheck = turnstileOn() && !turnstileToken;
  $: role = $page.url.searchParams.get("role");
  $: next = $page.url.searchParams.get("next");
  $: authQuery = authSearchParams({ next, role });
  $: emailTab = active === "email";
  $: signInHref = emailTab ? `/sign-in/email${authQuery}` : `/sign-in/phone${authQuery}`;

  function onPhoneInput(event) {
    const cleaned = event.currentTarget.value.replace(/[^\d+\s]/g, "").replace(/(?!^)\+/g, "");
    phone = cleaned;
    event.currentTarget.value = cleaned;
  }

  function selectMethod(nextMethod) {
    if (nextMethod === active) return;
    active = nextMethod;
    errorMessage = null;
    turnstileToken = "";
    widget?.reset();
    dispatch("close");
  }

  async function onSubmit() {
    errorMessage = null;
    loading = true;
    try {
      const res = await fetch(emailTab ? "/api/auth/signup" : "/api/auth/phone/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          emailTab
            ? { email, password, userName, turnstileToken }
            : { phone, password, userName, dial: country.dial, turnstileToken },
        ),
      });
      const body = await res.json().catch(() => ({}));
      widget?.reset();
      if (!res.ok) {
        errorMessage = body.error || "Could not create account";
        loading = false;
        return;
      }
      await invalidateAll();
      goto(safeNext(next, role));
    } catch {
      widget?.reset();
      errorMessage = "Something went wrong. Please try again.";
      loading = false;
    }
  }
</script>

<form class="flex w-full flex-col gap-[var(--auth-card-gap)]" on:submit|preventDefault={onSubmit}>
  <div class="flex w-full flex-col items-center gap-2 text-center">
    <span class="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-brand">
      CREATE ACCOUNT
    </span>
    <h1 class="m-0 font-display text-[length:var(--auth-title-size)] font-extrabold leading-[1.1] text-ink">
      Create your account
    </h1>
    <p class="m-0 text-sm leading-5 text-ink-secondary">
      Create an account to buy tickets and manage events
    </p>
  </div>

  <div
    class="relative grid w-full grid-cols-2 rounded-[12px] border border-paper-border bg-paper-cream p-1"
    role="tablist"
  >
    <span
      class="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-[9px] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-200 ease-out {emailTab ? '' : 'translate-x-full'}"
      aria-hidden="true"
    ></span>
    <button
      type="button"
      role="tab"
      class="relative z-10 flex min-w-0 items-center justify-center gap-1.5 rounded-[9px] px-2 py-2 text-xs font-semibold {emailTab ? 'text-ink' : 'text-ink-secondary'}"
      aria-selected={emailTab}
      on:click={() => selectMethod("email")}
    >
      <Mail class="shrink-0" size={14} strokeWidth={1.75} aria-hidden="true" />
      <span class="truncate">Email</span>
    </button>
    <button
      type="button"
      role="tab"
      class="relative z-10 flex min-w-0 items-center justify-center gap-1.5 rounded-[9px] px-2 py-2 text-xs font-semibold {emailTab ? 'text-ink-secondary' : 'text-ink'}"
      aria-selected={!emailTab}
      on:click={() => selectMethod("phone")}
    >
      <Phone class="shrink-0" size={14} strokeWidth={1.75} aria-hidden="true" />
      <span class="truncate">Phone Number</span>
    </button>
  </div>

  <div class="flex w-full flex-col gap-[var(--auth-form-gap)]">
    <AuthTextField
      id="{idPrefix}-username"
      label="Username"
      bind:value={userName}
      placeholder="e.g. musa_k"
      autocomplete="username"
    />

    {#key emailTab}
      <div in:fly={{ y: 6, duration: 180 }}>
        {#if emailTab}
          <AuthTextField
            id="{idPrefix}-email"
            label="Email Address"
            type="email"
            bind:value={email}
            placeholder="name@domain.com"
            autocomplete="email"
            showLeadingIcon={true}
            leadingIcon="mail"
          />
        {:else}
          <div class="flex w-full flex-col gap-[var(--auth-field-gap)]">
            <label for="{idPrefix}-phone" class="text-sm font-semibold text-ink">
              Phone number
            </label>
            <div
              class="flex h-[var(--auth-input-h)] items-center rounded-[var(--auth-input-radius)] border border-paper-border bg-white transition-shadow focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10"
            >
              <RegionSelector
                variant="field"
                {country}
                open={dialOpen}
                on:toggle
                on:close
                on:select
              />
              <input
                id="{idPrefix}-phone"
                type="tel"
                autocomplete="tel"
                inputmode="numeric"
                placeholder={country.placeholder}
                value={phone}
                on:input={onPhoneInput}
                required
                class="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
              />
              <span class="sr-only">Country code {country.dial}</span>
            </div>
          </div>
        {/if}
      </div>
    {/key}

    <AuthTextField
      id="{idPrefix}-password"
      label="Password"
      bind:value={password}
      placeholder="••••••••"
      autocomplete="new-password"
      showLeadingIcon={true}
      leadingIcon="lock"
      showPasswordToggle={true}
    />

    <TurnstileWidget bind:this={widget} bind:token={turnstileToken} action="signup" {media} />

    {#if errorMessage}
      <p class="m-0 text-sm text-red-600" role="alert">{errorMessage}</p>
    {/if}

    <AuthPrimaryButton disabled={loading || waitingForCheck}>
      {#if loading}
        Creating account...
      {:else}
        Create Account
        <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
      {/if}
    </AuthPrimaryButton>
  </div>

  <div class="flex w-full flex-col items-center gap-3 text-center">
    <p class="m-0 font-display text-sm text-ink-secondary">
      Already have an account?
      <a href={signInHref} class="inline-flex items-center gap-1 font-bold text-brand hover:underline">
        Sign In
        <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
      </a>
    </p>
    <hr class="m-0 w-full border-0 border-t border-paper-border" />
    <LegalConsentNote action="creating an account" tone="text-ink-muted" class="w-full text-center" />
  </div>
</form>
