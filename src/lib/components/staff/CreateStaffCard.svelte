<script>
  // @ts-nocheck
  import { createEventDispatcher } from "svelte";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import Eye from "lucide-svelte/icons/eye";
  import EyeOff from "lucide-svelte/icons/eye-off";
  import Mail from "lucide-svelte/icons/mail";
  import Phone from "lucide-svelte/icons/phone";
  import { AUTH_COUNTRIES, DEFAULT_COUNTRY } from "$lib/auth/countries";
  import RegionSelector from "$lib/components/auth/RegionSelector.svelte";
  import EventMultiSelect from "./EventMultiSelect.svelte";
  import StaffNotice from "./StaffNotice.svelte";

  /** @type {{ id: string, name: string, date: string | null }[]} */
  export let eligibleEvents = [];
  /** @type {{ tone: "error" | "success", text: string } | null} */
  export let notice = null;

  const STAFF_CODES = ["SL", "NG", "GH", "UK"];
  const staffCountries = AUTH_COUNTRIES.filter((country) => STAFF_CODES.includes(country.code));
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const dispatch = createEventDispatcher();

  let method = "phone";
  let country = DEFAULT_COUNTRY;
  let dialOpen = false;
  let national = "";
  let email = "";
  let label = "";
  let password = "";
  let showPassword = false;
  /** @type {string[]} */
  let selected = [];
  let errors = { contact: "", password: "", events: "" };
  let saving = false;

  $: emailTab = method === "email";
  $: passwordOk = password.length >= 8;

  function digitsOnly(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function formatNational(digits, placeholder) {
    const sizes = String(placeholder || "")
      .split(" ")
      .map((part) => part.replace(/\D/g, "").length)
      .filter(Boolean);
    const parts = [];
    let index = 0;
    for (const size of sizes) {
      if (index >= digits.length) break;
      parts.push(digits.slice(index, index + size));
      index += size;
    }
    if (index < digits.length) parts.push(digits.slice(index));
    return parts.join(" ");
  }

  function onNationalInput(event) {
    const digits = digitsOnly(event.currentTarget.value);
    national = formatNational(digits, country.placeholder);
    event.currentTarget.value = national;
    errors = { ...errors, contact: "" };
  }

  function nationalDigits() {
    let digits = digitsOnly(national);
    if (digits.startsWith("0")) digits = digits.slice(1);
    return digits;
  }

  function expectedLength() {
    return Array.isArray(country.national) ? country.national[1] : country.national;
  }

  function contactValue() {
    if (emailTab) return email.trim();
    return `${country.dial}${nationalDigits()}`;
  }

  function selectMethod(next) {
    if (next === method) return;
    method = next;
    errors = { contact: "", password: "", events: "" };
    dialOpen = false;
  }

  function generatePassword() {
    const n = Math.floor(1000 + Math.random() * 9000);
    password = `Gate${n}`;
    showPassword = true;
    errors = { ...errors, password: "" };
  }

  function alreadyStaffText(added) {
    if (!added) return "Already your staff. No new events added. Password unchanged.";
    return `Already your staff. ${added} event${added === 1 ? "" : "s"} added. Password unchanged.`;
  }

  async function submit() {
    const digits = nationalDigits();
    const contactError = emailTab
      ? EMAIL_RE.test(email.trim())
        ? ""
        : "Enter a valid email address."
      : digits.length === expectedLength()
        ? ""
        : `${country.name} numbers use ${expectedLength()} digits after ${country.dial}.`;
    errors = {
      contact: contactError,
      password: passwordOk ? "" : "Password must be at least 8 characters.",
      events: selected.length > 0 ? "" : "Select at least one event.",
    };
    if (errors.contact || errors.password || errors.events) return;

    saving = true;
    try {
      const res = await fetch("/api/staff/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact: contactValue(),
          password,
          eventIds: selected,
          label: label.trim(),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.success) {
        if (body.field === "contact" || body.field === "password" || body.field === "events") {
          errors = { ...errors, [body.field]: body.error || "Check this field." };
        } else if (body.field === "label") {
          errors = { ...errors, contact: body.error || "Label must be 80 characters or less." };
        } else {
          dispatch("notice", {
            tone: "error",
            text: body.error || "Something went wrong. Try again.",
          });
        }
        return;
      }

      if (body.alreadyStaff) {
        dispatch("result", {
          alreadyStaff: true,
          message: [alreadyStaffText(body.added), body.labelWarning].filter(Boolean).join(" "),
        });
        password = "";
        selected = [];
        return;
      }

      dispatch("result", {
        alreadyStaff: false,
        contact: body.contact,
        password,
        label: label.trim(),
        labelWarning: body.labelWarning || "",
      });
    } catch {
      dispatch("notice", {
        tone: "error",
        text: "Couldn't reach SOS SEATS. Check your connection and try again.",
      });
    } finally {
      saving = false;
    }
  }
</script>

<form
  class="relative flex w-full flex-col gap-4 rounded-2xl border border-paper-border bg-white p-4 shadow-[0_4px_6px_rgba(0,0,0,0.04)]"
  novalidate
  on:submit|preventDefault={submit}
>
  <span class="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-brand to-orange-300" aria-hidden="true"></span>

  <div class="flex flex-col gap-2 pt-1">
    <span class="self-start rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-brand">
      New scanner
    </span>
    <h2 class="m-0 text-lg font-extrabold text-ink">Create Staff Account</h2>
    <p class="m-0 text-sm text-ink-secondary">
      Set a login for door staff. They can only scan the events you assign.
    </p>
  </div>

  {#if notice}
    <StaffNotice tone={notice.tone}>{notice.text}</StaffNotice>
  {/if}

  <div
    class="relative grid w-full grid-cols-2 rounded-[12px] border border-paper-border bg-paper-cream p-1"
    role="tablist"
  >
    <span
      class="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-[9px] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08)] transition-transform duration-200 ease-out {emailTab
        ? 'translate-x-full'
        : ''}"
      aria-hidden="true"
    ></span>
    <button
      type="button"
      role="tab"
      class="relative z-10 flex items-center justify-center gap-1.5 rounded-[9px] px-2 py-2 text-xs font-semibold {emailTab
        ? 'text-ink-secondary'
        : 'text-ink'}"
      aria-selected={!emailTab}
      on:click={() => selectMethod("phone")}
    >
      <Phone size={14} aria-hidden="true" />
      Phone Number
    </button>
    <button
      type="button"
      role="tab"
      class="relative z-10 flex items-center justify-center gap-1.5 rounded-[9px] px-2 py-2 text-xs font-semibold {emailTab
        ? 'text-ink'
        : 'text-ink-secondary'}"
      aria-selected={emailTab}
      on:click={() => selectMethod("email")}
    >
      <Mail size={14} aria-hidden="true" />
      Email
    </button>
  </div>

  {#if emailTab}
    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold text-ink">Email</span>
      <span
        class="flex h-11 items-center gap-2 rounded-xl border bg-white px-3 {errors.contact
          ? 'border-red-500'
          : 'border-paper-border focus-within:border-brand'}"
      >
        <Mail size={16} class="shrink-0 text-ink-muted" aria-hidden="true" />
        <input
          type="email"
          bind:value={email}
          autocomplete="off"
          placeholder="name@domain.com"
          class="w-full border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
          on:input={() => (errors = { ...errors, contact: "" })}
        />
      </span>
    </label>
  {:else}
    <div class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold text-ink">Phone number</span>
      <div
        class="flex h-11 items-center rounded-xl border bg-white {errors.contact
          ? 'border-red-500'
          : 'border-paper-border focus-within:border-brand'}"
      >
        <RegionSelector
          variant="field"
          countries={staffCountries}
          {country}
          open={dialOpen}
          on:toggle={() => (dialOpen = !dialOpen)}
          on:close={() => (dialOpen = false)}
          on:select={(event) => {
            country = event.detail;
            dialOpen = false;
            national = formatNational(digitsOnly(national), country.placeholder);
            errors = { ...errors, contact: "" };
          }}
        />
        <input
          type="tel"
          inputmode="numeric"
          autocomplete="tel"
          placeholder={country.placeholder}
          value={national}
          class="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
          on:input={onNationalInput}
        />
      </div>
    </div>
  {/if}
  {#if errors.contact}
    <p class="m-0 text-sm text-red-600" role="alert">{errors.contact}</p>
  {/if}

  <label class="flex flex-col gap-1.5">
    <span class="text-sm font-semibold text-ink">Gate / staff label <span class="font-normal text-ink-muted">(optional)</span></span>
    <input
      type="text"
      bind:value={label}
      maxlength="80"
      placeholder="e.g. Main Gate - Musa"
      class="h-11 rounded-xl border border-paper-border bg-white px-3 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand"
    />
  </label>

  <div class="flex flex-col gap-1.5">
    <div class="flex items-center justify-between gap-2">
      <span class="text-sm font-semibold text-ink">Password</span>
      <button type="button" class="text-xs font-bold text-brand hover:underline" on:click={generatePassword}>
        Generate
      </button>
    </div>
    <div
      class="flex h-11 items-center gap-2 rounded-xl border bg-white px-3 {errors.password
        ? 'border-red-500'
        : 'border-paper-border focus-within:border-brand'}"
    >
      {#if showPassword}
        <input
          type="text"
          bind:value={password}
          autocomplete="new-password"
          placeholder="At least 8 characters"
          class="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
          on:input={() => (errors = { ...errors, password: "" })}
        />
      {:else}
        <input
          type="password"
          bind:value={password}
          autocomplete="new-password"
          placeholder="At least 8 characters"
          class="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
          on:input={() => (errors = { ...errors, password: "" })}
        />
      {/if}
      <span class="shrink-0 text-[11px] font-bold {passwordOk ? 'text-emerald-600' : 'text-ink-muted'}">
        {passwordOk ? "✓ 8+ chars" : `${password.length}/8 chars`}
      </span>
      <button
        type="button"
        class="text-ink-muted"
        aria-label={showPassword ? "Hide password" : "Show password"}
        on:click={() => (showPassword = !showPassword)}
      >
        {#if showPassword}
          <EyeOff size={16} />
        {:else}
          <Eye size={16} />
        {/if}
      </button>
    </div>
    {#if errors.password}
      <p class="m-0 text-sm text-red-600" role="alert">{errors.password}</p>
    {/if}
  </div>

  <EventMultiSelect
    events={eligibleEvents}
    {selected}
    error={errors.events}
    idPrefix="create-staff-event"
    on:change={(event) => {
      selected = event.detail;
      errors = { ...errors, events: "" };
    }}
  />

  <button
    type="submit"
    class="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-brand text-sm font-extrabold text-white hover:brightness-105 disabled:opacity-60"
    disabled={saving || eligibleEvents.length === 0}
  >
    {saving ? "Creating..." : "Create Staff Login"}
    {#if !saving}
      <ArrowRight size={16} aria-hidden="true" />
    {/if}
  </button>
</form>
