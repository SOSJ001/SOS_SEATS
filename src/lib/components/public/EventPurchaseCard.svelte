<script>
  // @ts-nocheck
  /**
   * Purchase Tickets card for the marketplace event detail page.
   */
  import Minus from "lucide-svelte/icons/minus";
  import Plus from "lucide-svelte/icons/plus";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import MmProviderLogo from "$lib/components/public/MmProviderLogo.svelte";
  import { formatBookingFeeNote } from "$lib/fees";

  /** @type {Array<{ id: string, name: string, price: number, description?: string, available_quantity?: number }>} */
  export let ticketTypes = [];
  /** @type {Record<string, number>} */
  export let selectedTickets = {};
  export let bookingFee = 0;
  export let totalWithFee = 0;
  export let ctaLabel = "Buy";
  export let disclaimer = "";
  export let disabled = false;
  export let loading = false;
  export let salesOpen = true;
  /** Show Orange Money / Afrimoney secondary actions under primary CTA */
  export let showMmMethods = false;
  export let processingOrangeMoney = false;
  export let processingAfrimoney = false;

  /** @type {(id: string, qty: number) => void} */
  export let onQuantityChange = () => {};
  /** @type {() => void} */
  export let onPrimary = () => {};
  /** @type {() => void} */
  export let onOrangeMoney = () => {};
  /** @type {() => void} */
  export let onAfrimoney = () => {};

  $: feeLabel = formatBookingFeeNote();
  $: totalQty = Object.values(selectedTickets).reduce((sum, qty) => sum + (qty || 0), 0);
  $: buttonLabel = loading
    ? "Please wait…"
    : disabled || totalQty === 0
      ? "Select a ticket"
      : ctaLabel === "Claim Free"
        ? "Claim Free"
        : `Buy ${totalQty} ${totalQty === 1 ? "ticket" : "tickets"}`;

  function formatPrice(price) {
    if (price === 0 || price == null) return "Free";
    return `NLe ${Number(price).toFixed(price % 1 === 0 ? 0 : 2)}`;
  }

  function formatMoney(n) {
    const v = Number(n) || 0;
    return `NLe ${v.toFixed(2)}`;
  }
</script>

<div class="flex w-full flex-col gap-4 rounded-3xl border border-paper-border bg-paper p-5 text-ink shadow-public-card">
  <h2 class="m-0 font-display text-lg font-extrabold text-ink">Purchase Tickets</h2>

  <div class="flex flex-col gap-2">
    {#each ticketTypes as ticket (ticket.id)}
      {@const qty = selectedTickets[ticket.id] || 0}
      {@const soldOut = (ticket.available_quantity ?? 0) <= 0}
      <div
        class="flex items-center justify-between gap-3 rounded-2xl border p-3 transition-all {qty > 0
          ? 'border-brand bg-brand-soft'
          : 'border-paper-border bg-paper-cream'} {soldOut ? 'opacity-60' : ''}"
      >
        <div class="min-w-0 flex-1">
          <p class="m-0 font-display text-sm font-bold text-ink">{ticket.name}</p>
          {#if ticket.description}
            <p class="m-0 mt-1 text-xs text-ink-secondary">{ticket.description}</p>
          {/if}
          <p class="m-0 mt-1 text-xs font-bold text-brand">{formatPrice(ticket.price)}</p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <button
            type="button"
            class="flex size-8 items-center justify-center rounded-lg border border-paper-border bg-paper text-ink-secondary disabled:opacity-40"
            disabled={soldOut || qty <= 0 || loading}
            aria-label="Decrease {ticket.name}"
            on:click={() => onQuantityChange(ticket.id, Math.max(0, qty - 1))}
          >
            <Minus size={14} />
          </button>
          <span class="w-5 text-center text-sm font-bold text-ink">{qty}</span>
          <button
            type="button"
            class="flex size-8 items-center justify-center rounded-lg bg-brand text-white disabled:opacity-40"
            disabled={soldOut || loading}
            aria-label="Increase {ticket.name}"
            on:click={() => onQuantityChange(ticket.id, qty + 1)}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
    {/each}
  </div>

  <div class="flex flex-col gap-2 border-t border-paper-border pt-3 text-xs">
    {#if bookingFee > 0}
      <div class="flex items-start justify-between">
        <span class="text-ink-secondary">Booking fee ({feeLabel})</span>
        <span class="text-ink">{formatMoney(bookingFee)}</span>
      </div>
    {:else}
      <div class="hidden items-start justify-between lg:flex">
        <span class="text-ink-secondary">Booking fee ({feeLabel})</span>
        <span class="text-ink">{formatMoney(bookingFee)}</span>
      </div>
    {/if}
    <div class="flex items-center justify-between">
      <span class="text-sm font-bold text-ink">Total Price</span>
      <span class="font-display text-lg font-extrabold text-brand">
        {totalWithFee > 0 ? formatMoney(totalWithFee) : "Free"}
      </span>
    </div>
  </div>

  {#if salesOpen}
    <button
      type="button"
      class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl font-display text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:bg-paper-border disabled:text-ink-muted {disabled
        ? 'bg-paper-border text-ink-muted'
        : 'bg-brand shadow-public-cta'}"
      {disabled}
      on:click={onPrimary}
    >
      {buttonLabel}
      {#if !disabled && !loading && ctaLabel !== "Claim Free"}
        <ArrowRight size={16} aria-hidden="true" />
      {/if}
    </button>
  {:else}
    <p class="m-0 rounded-xl bg-paper-cream px-3 py-3 text-center text-sm font-semibold text-ink-secondary">
      Tickets are not on sale right now.
    </p>
  {/if}

  {#if showMmMethods}
    <div class="flex flex-col gap-2">
      <button
        type="button"
        class="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-brand/40 bg-paper py-3 text-sm font-bold text-brand disabled:opacity-50"
        disabled={processingOrangeMoney || loading}
        aria-label="Orange Money"
        on:click={onOrangeMoney}
      >
        {#if processingOrangeMoney}
          Setting up…
        {:else}
          <MmProviderLogo provider="orange_money" class="h-6" />
        {/if}
      </button>
      <button
        type="button"
        class="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ink/20 bg-paper py-3 text-sm font-bold text-ink disabled:opacity-50"
        disabled={processingAfrimoney || loading}
        aria-label="Afrimoney"
        on:click={onAfrimoney}
      >
        {#if processingAfrimoney}
          Setting up…
        {:else}
          <MmProviderLogo provider="afrimoney" class="h-6" />
        {/if}
      </button>
    </div>
  {/if}

  {#if disclaimer}
    <p class="m-0 hidden text-xs leading-5 text-ink-secondary lg:block">
      {disclaimer}
    </p>
  {/if}
</div>
