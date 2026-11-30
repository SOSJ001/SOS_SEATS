<script>
  // @ts-nocheck
  /**
   * Organiser dashboard overview stats (mobile-first; lg 3-col).
   */
  import Layers from "lucide-svelte/icons/layers";
  import Ticket from "lucide-svelte/icons/ticket";
  import Wallet from "lucide-svelte/icons/wallet";

  export let totalEvents = 0;
  export let activeEvents = 0;
  export let ticketsSold = 0;
  export let totalCapacity = 0;
  export let revenueValue = 0;
  export let currency = "NLe";

  $: soldPct =
    totalCapacity > 0 ? ((ticketsSold / totalCapacity) * 100).toFixed(1) : "0.0";
  $: formattedRevenue = `${currency} ${Number(revenueValue || 0).toLocaleString(
    undefined,
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  )}`;
</script>

<section
  aria-label="Dashboard overview"
  class="grid grid-cols-2 gap-2.5 lg:grid-cols-3 lg:gap-4"
>
  <div
    class="col-span-2 flex flex-col justify-between gap-3 rounded-2xl border border-brand/25 bg-gradient-to-br from-brand-soft via-white to-paper-cream p-4 shadow-[0_2px_10px_-3px_rgba(18,4,28,0.05)] lg:col-span-1"
  >
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span
          class="flex size-8 items-center justify-center rounded-xl bg-brand/10 text-brand"
          aria-hidden="true"
        >
          <Wallet class="size-4" />
        </span>
        <span class="text-[11px] font-extrabold uppercase tracking-wider text-ink-secondary">
          Total Revenue
        </span>
      </div>

      <span
        class="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700"
      >
        All sales
      </span>
    </div>

    <div class="flex items-baseline justify-between gap-2">
      <p
        class="m-0 font-display text-[28px] font-extrabold leading-none tracking-tight tabular-nums text-ink"
      >
        {formattedRevenue}
      </p>
    </div>
  </div>

  <div
    class="flex flex-col justify-between gap-3 rounded-2xl border border-paper-border bg-white p-3.5 shadow-[0_2px_10px_-3px_rgba(18,4,28,0.04)] sm:p-4"
  >
    <div class="flex items-center justify-between gap-1.5">
      <span
        class="flex size-7 items-center justify-center rounded-lg bg-brand-soft text-brand"
        aria-hidden="true"
      >
        <Layers class="size-3.5" />
      </span>
      <span
        class="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand"
      >
        {activeEvents} active
      </span>
    </div>

    <div>
      <p
        class="m-0 font-display text-[22px] font-extrabold leading-tight tracking-tight tabular-nums text-ink sm:text-[24px]"
      >
        {totalEvents.toLocaleString()}
      </p>
      <p class="m-0 mt-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
        Total Events
      </p>
    </div>
  </div>

  <div
    class="flex flex-col justify-between gap-3 rounded-2xl border border-paper-border bg-white p-3.5 shadow-[0_2px_10px_-3px_rgba(18,4,28,0.04)] sm:p-4"
  >
    <div class="flex items-center justify-between gap-1.5">
      <span
        class="flex size-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"
        aria-hidden="true"
      >
        <Ticket class="size-3.5" />
      </span>
      <span
        class="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-emerald-700"
      >
        {soldPct}%
      </span>
    </div>

    <div>
      <p
        class="m-0 font-display text-[22px] font-extrabold leading-tight tracking-tight tabular-nums text-ink sm:text-[24px]"
      >
        {ticketsSold.toLocaleString()}<span class="text-[14px] font-semibold text-ink-secondary">
          /{totalCapacity.toLocaleString()}
        </span>
      </p>
      <p class="m-0 mt-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
        Tickets Sold
      </p>
    </div>
  </div>
</section>
