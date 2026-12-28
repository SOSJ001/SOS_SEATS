<script>
  // @ts-nocheck
  /** Payment method and mobile-money number. Submission stays on the page. */
  import { onMount } from "svelte";
  import Check from "lucide-svelte/icons/check";
  import ChevronDown from "lucide-svelte/icons/chevron-down";
  import ChevronRight from "lucide-svelte/icons/chevron-right";
  import Lock from "lucide-svelte/icons/lock";
  import ShieldCheck from "lucide-svelte/icons/shield-check";
  import LegalConsentNote from "$lib/components/legal/LegalConsentNote.svelte";
  import MmProviderLogo from "$lib/components/public/MmProviderLogo.svelte";
  import { formatSlPhone, slPaymentMethodForPhonePrefix } from "$lib/slPhone";

  /** @type {Array<{ name: string, quantity: number, lineTotal: number }>} */
  export let lineItems = [];
  export let bookingFee = 0;
  export let totalWithFee = 0;
  /** @type {"orange_money" | "afrimoney"} */
  export let paymentMethod = "orange_money";
  export let phone = "";
  export let buyerName = "";
  export let showBuyerName = false;
  export let loading = false;
  /** @type {() => void} */
  export let onGenerate = () => {};

  const fieldId = `mm-phone-${Math.random().toString(36).slice(2, 8)}`;
  const nameFieldId = `mm-name-${Math.random().toString(36).slice(2, 8)}`;
  let summaryOpen = false;
  let focused = false;
  let localDigits = "";
  let matchedPhone = "";

  onMount(() => {
    summaryOpen = window.matchMedia("(min-width: 1024px)").matches;
  });

  $: totalQty = lineItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
  $: tierName =
    lineItems.length === 1
      ? lineItems[0].name
      : lineItems.map((item) => item.name).filter(Boolean).join(", ");
  $: placeholder = paymentMethod === "afrimoney" ? "77 123 456" : "76 123 456";
  $: localDisplay = groupLocal(localDigits);

  $: if (!focused) localDigits = digitsFromStored(phone);
  $: matchWalletFromPhone(phone || localDigits);

  function formatMoney(n) {
    const value = Number(n) || 0;
    return `NLe ${value.toFixed(2)}`;
  }

  function groupLocal(digits) {
    const body = String(digits || "").slice(0, 8);
    return [body.slice(0, 2), body.slice(2, 5), body.slice(5, 8)].filter(Boolean).join(" ");
  }

  function digitsFromStored(value) {
    const raw = String(value || "").replace(/\D/g, "");
    if (raw.startsWith("232")) return raw.slice(3, 11);
    if (raw.startsWith("0")) return raw.slice(1, 9);
    return raw.slice(0, 8);
  }

  function onPhoneInput(event) {
    let digits = event.currentTarget.value.replace(/\D/g, "");
    if (digits.startsWith("232")) digits = digits.slice(3);
    if (digits.startsWith("0")) digits = digits.slice(1);
    digits = digits.slice(0, 8);
    localDigits = digits;
    phone = formatSlPhone(digits) || digits;
  }

  function matchWalletFromPhone(raw) {
    const nextPhone = String(raw || "");
    if (nextPhone === matchedPhone) return;
    matchedPhone = nextPhone;
    const matched = slPaymentMethodForPhonePrefix(nextPhone);
    if (!matched || matched === paymentMethod) return;
    paymentMethod = matched;
  }
</script>

<div class="flex w-full min-w-0 flex-col gap-5">
  <div class="flex justify-center">
    <span class="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-brand">
      <Lock size={12} aria-hidden="true" />
      Secure checkout
    </span>
  </div>

  <div class="rounded-[16px] border border-[#ECE9E2] bg-[#FAF9F6] p-4">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="m-0 text-[10.5px] font-bold uppercase tracking-wider text-[#94A3B8]">Total Due</p>
        <p class="m-0 font-display text-[23px] font-extrabold tabular-nums text-brand">{formatMoney(totalWithFee)}</p>
      </div>
      <button
        type="button"
        class="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#475569]"
        aria-expanded={summaryOpen}
        on:click={() => (summaryOpen = !summaryOpen)}
      >
        <span class="max-w-[140px] truncate">{totalQty}× {tierName || "Ticket"}</span>
        <ChevronDown size={14} class="shrink-0 transition-transform {summaryOpen ? 'rotate-180' : ''}" />
      </button>
    </div>
    {#if summaryOpen}
      <div class="mt-3 flex flex-col gap-2 border-t border-dashed border-[#DFDCD4] pt-3">
        {#each lineItems as item (item.name + item.quantity)}
          <div class="flex items-start justify-between gap-3 text-[13px]">
            <span class="min-w-0 text-[#475569]">{item.name} (Qty {item.quantity})</span>
            <span class="shrink-0 font-bold tabular-nums text-[#0F172A]">{formatMoney(item.lineTotal)}</span>
          </div>
        {/each}
        <div class="flex items-start justify-between gap-3 text-[13px]">
          <span class="text-[#475569]">Service Booking Fee (per order)</span>
          <span class="shrink-0 font-bold tabular-nums text-[#0F172A]">{formatMoney(bookingFee)}</span>
        </div>
      </div>
    {/if}
  </div>

  <div class="flex flex-col gap-2.5">
    <p class="m-0 text-[11px] font-bold uppercase tracking-[0.06em] text-[#475569]">Select payment method</p>
    <div class="grid grid-cols-2 gap-2.5">
      <button
        type="button"
        class="relative flex h-[52px] items-center justify-center rounded-[14px] px-3 {paymentMethod === 'orange_money'
          ? 'border-[1.5px] border-brand bg-brand-soft shadow-[0_4px_14px_-4px_rgba(255,90,31,0.14)]'
          : 'border border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#FAF9F6]'}"
        aria-label="Orange Money"
        aria-pressed={paymentMethod === "orange_money"}
        on:click={() => (paymentMethod = "orange_money")}
      >
        {#if paymentMethod === "orange_money"}
          <span class="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white">
            <Check size={10} />
          </span>
        {/if}
        <MmProviderLogo provider="orange_money" class="h-6" />
      </button>
      <button
        type="button"
        class="relative flex h-[52px] items-center justify-center rounded-[14px] px-3 {paymentMethod === 'afrimoney'
          ? 'border-[1.5px] border-brand bg-brand-soft shadow-[0_4px_14px_-4px_rgba(255,90,31,0.14)]'
          : 'border border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#FAF9F6]'}"
        aria-label="Afrimoney"
        aria-pressed={paymentMethod === "afrimoney"}
        on:click={() => (paymentMethod = "afrimoney")}
      >
        {#if paymentMethod === "afrimoney"}
          <span class="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white">
            <Check size={10} />
          </span>
        {/if}
        <MmProviderLogo provider="afrimoney" class="h-6" />
      </button>
    </div>
  </div>

  {#if showBuyerName}
    <div class="flex flex-col gap-2">
      <label class="m-0 text-[12.5px] font-semibold text-[#1E293B]" for={nameFieldId}>
        Full name
      </label>
      <input
        id={nameFieldId}
        type="text"
        autocomplete="name"
        maxlength="100"
        bind:value={buyerName}
        placeholder="Name on the ticket"
        class="h-[46px] w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3 text-[15px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
    </div>
  {/if}

  <div class="flex flex-col gap-2">
    <label class="m-0 text-[12.5px] font-semibold text-[#1E293B]" for={fieldId}>
      Mobile Money Phone Number
    </label>
    <div class="flex">
      <span class="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-l-[12px] border border-r-0 border-[#E2E8F0] bg-[#F8FAFC] px-3">
        <span class="flex h-3.5 w-5 flex-col overflow-hidden rounded-[2px]" aria-hidden="true">
          <span class="h-1/3 bg-[#1EB53A]"></span>
          <span class="h-1/3 bg-white"></span>
          <span class="h-1/3 bg-[#0072C6]"></span>
        </span>
        <span class="text-[13px] font-semibold tabular-nums text-[#334155]">+232</span>
      </span>
      <input
        id={fieldId}
        type="tel"
        inputmode="numeric"
        autocomplete="tel-national"
        value={localDisplay}
        {placeholder}
        class="h-[46px] min-w-0 flex-1 rounded-r-[12px] border border-[#E2E8F0] bg-white px-3 text-[15px] tabular-nums text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-brand focus:ring-2 focus:ring-brand/20"
        on:focus={() => (focused = true)}
        on:blur={() => (focused = false)}
        on:input={onPhoneInput}
      />
    </div>
  </div>

  <button
    type="button"
    disabled={loading}
    class="mt-1 flex h-12 w-full items-center justify-center gap-1 rounded-[13px] bg-brand text-[14.5px] font-bold text-white shadow-[0_6px_18px_-4px_rgba(255,85,0,0.45)] hover:brightness-95 active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-50"
    on:click={onGenerate}
  >
    {loading ? "Creating…" : "Generate Payment Code"}
    {#if !loading}
      <ChevronRight size={16} />
    {/if}
  </button>
  <LegalConsentNote action="paying" tone="text-[#94A3B8]" class="text-center" />

  <div class="flex items-center gap-3 rounded-[13px] border border-[#ECE9E2] bg-[#FAF9F6] px-3.5 py-3">
    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
      <ShieldCheck size={18} />
    </span>
    <p class="m-0 min-w-0 text-left">
      <span class="block text-[13px] font-bold text-[#1E293B]">Processed by Monime · Instant Guest List</span>
      <span class="mt-0.5 block text-[12px] leading-[1.4] text-[#64748B]">
        Approve the prompt on your phone and your QR ticket issues automatically.
      </span>
    </p>
  </div>
</div>
