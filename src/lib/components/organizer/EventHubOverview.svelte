<script>
  // @ts-nocheck
  /** Overview panel: guest stats, ticket sales, and revenue. */
  import Users from "lucide-svelte/icons/users";
  import CheckCircle2 from "lucide-svelte/icons/check-circle-2";
  import Ticket from "lucide-svelte/icons/ticket";
  import Lock from "lucide-svelte/icons/lock";
  import LockOpen from "lucide-svelte/icons/lock-open";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import {
    calculateOrganiserPlatformFee,
    formatPlatformFeePercent,
    getPlatformFeePercent,
  } from "$lib/fees";
  import { isPrivateEvent, isPrivateInviteName } from "$lib/eventVisibility.js";
  import {
    escrowReleaseMs,
    formatEscrowRelease,
    isEscrowUnlocked,
  } from "$lib/eventEnd";

  /** @type {any} */
  export let event = null;

  const BAR_COLORS = ["#ff5a1f", "#d97706", "#7c3aed", "#10b981"];
  const METHOD_LABELS = {
    orange_money: "Orange Money",
    afrimoney: "Afrimoney",
    solana: "Solana",
  };
  const METHOD_COLORS = {
    orange_money: "#ff5a1f",
    afrimoney: "#3b82f6",
    solana: "#7c3aed",
  };
  const FALLBACK_COLORS = ["#d97706", "#10b981", "#3b82f6", "#db2777"];
  const METHOD_ORDER = ["orange_money", "afrimoney", "solana"];

  let sortKey = "revenue";

  $: guests = Array.isArray(event?.guests) ? event.guests : [];
  $: guestCount = guests.length;
  $: checkedIn = guests.filter((g) => {
    const s = String(g.status || "").toLowerCase();
    return s === "checked_in" || s === "checked-in";
  }).length;
  $: checkInRate =
    guestCount > 0 ? Math.round((checkedIn / guestCount) * 100) : 0;
  $: privateIssued = guests.filter((g) => {
    const status = String(g.status || "").toLowerCase();
    return (
      status === "issued" ||
      isPrivateInviteName(g.ticketType) ||
      g.specialRequirements === "private_issue"
    );
  }).length;
  $: isPrivate = isPrivateEvent(event);
  $: capacity = Number(event?.totalCapacity) || 0;
  $: capacityPct =
    capacity > 0 ? Math.min(100, Math.round((guestCount / capacity) * 100)) : 0;
  $: seatsLeft = Math.max(0, capacity - guestCount);

  $: salesTypes = (
    Array.isArray(event?.ticketTypes) ? event.ticketTypes : []
  ).filter((t) => !isPrivateInviteName(t.name));
  $: tierSold = salesTypes.reduce((sum, t) => sum + (Number(t.sold) || 0), 0);
  $: tierCapacity = salesTypes.reduce(
    (sum, t) => sum + (Number(t.quantity) || 0),
    0
  );
  $: tierLeft = salesTypes.reduce(
    (sum, t) => sum + Math.max(0, Number(t.remaining) || 0),
    0
  );
  $: ranked = [...salesTypes].sort((a, b) => {
    if (sortKey === "sold") return (Number(b.sold) || 0) - (Number(a.sold) || 0);
    const revenueOf = (t) => (Number(t.price) || 0) * (Number(t.sold) || 0);
    return revenueOf(b) - revenueOf(a);
  });
  $: topSellerKey = (() => {
    let key = null;
    let best = 0;
    for (const t of salesTypes) {
      const revenue = (Number(t.price) || 0) * (Number(t.sold) || 0);
      if (revenue > best) {
        best = revenue;
        key = tierKey(t);
      }
    }
    return key;
  })();

  $: totalRevenue = Number(event?.totalRevenue) || 0;
  $: platformFee = calculateOrganiserPlatformFee(totalRevenue);
  $: netProceeds = Math.round((totalRevenue - platformFee) * 100) / 100;
  $: platformFeeLabel = formatPlatformFeePercent();
  $: feePoints = getPlatformFeePercent();
  $: payoutPoints = Math.max(0, 100 - feePoints);
  $: feeBar = Math.min(100, Math.max(0, feePoints));
  $: payoutBar = Math.min(100, Math.max(0, 100 - feeBar));
  $: paidOrderCount = Number(event?.paidOrderCount) || 0;
  $: compPasses = guests.filter((g) => {
    const name = String(g.ticketType || "").trim().toLowerCase();
    return salesTypes.some(
      (t) =>
        String(t.name || "").trim().toLowerCase() === name &&
        Number(t.price) === 0
    );
  }).length;
  $: mixRows = buildMix(event?.paymentMix);
  $: releaseMs = escrowReleaseMs(event);
  $: releaseAt = formatEscrowRelease(releaseMs);
  $: escrowUnlocked = isEscrowUnlocked(event);
  $: issueHref = `/dashboard/events/eventDetails?id=${encodeURIComponent(
    event?.id || ""
  )}&tab=generate`;

  function tierKey(t) {
    return t?.id || t?.name || "";
  }

  function tierColor(t) {
    const index = salesTypes.findIndex((row) => tierKey(row) === tierKey(t));
    return BAR_COLORS[(index < 0 ? 0 : index) % BAR_COLORS.length];
  }

  function formatNle(amount) {
    const n = Number(amount) || 0;
    const whole = Number.isInteger(n) || Math.abs(n - Math.round(n)) < 0.001;
    return `NLe ${new Intl.NumberFormat("en-US", {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(n)}`;
  }

  function formatPoints(n) {
    const v = Number(n) || 0;
    const rounded =
      Math.abs(v - Math.round(v)) < 1e-9
        ? String(Math.round(v))
        : String(Number(v.toFixed(2)));
    return `${rounded}%`;
  }

  function unitPrice(price) {
    const n = Number(price);
    if (!Number.isFinite(n) || n === 0) return "Free";
    return formatNle(n);
  }

  function methodLabel(method) {
    const key = String(method || "other").toLowerCase();
    if (METHOD_LABELS[key]) return METHOD_LABELS[key];
    return key
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function buildMix(raw) {
    const visible = (Array.isArray(raw) ? raw : [])
      .map((row) => ({
        method: String(row?.method || "other").toLowerCase(),
        amount: Number(row?.amount) || 0,
        orders: Number(row?.orders) || 0,
      }))
      .filter((row) => row.amount > 0);
    visible.sort((a, b) => {
      const ia = METHOD_ORDER.indexOf(a.method);
      const ib = METHOD_ORDER.indexOf(b.method);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    const total = visible.reduce((sum, row) => sum + row.amount, 0);
    return visible.map((row, i) => ({
      ...row,
      label: methodLabel(row.method),
      color: METHOD_COLORS[row.method] || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
      pct: total > 0 ? Math.round((row.amount / total) * 100) : 0,
    }));
  }

  function countLabel(n, singular, plural) {
    return `${n} ${n === 1 ? singular : plural}`;
  }
</script>

{#if event}
  <div class="flex w-full min-w-0 flex-col gap-3.5 lg:gap-5">
    <div
      class="flex min-w-0 snap-x snap-mandatory gap-2.5 overflow-x-auto pb-0.5 [scrollbar-width:none] lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
    >
      <div class="flex min-w-[156px] shrink-0 snap-start flex-col justify-between rounded-[18px] border border-paper-border bg-paper p-3.5 sm:p-4 lg:min-w-0">
        <div class="flex items-start justify-between gap-2">
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-brand-soft text-brand" aria-hidden="true">
            <Users class="h-3.5 w-3.5" />
          </span>
          {#if capacity > 0}
            <span class="rounded-md bg-brand-soft px-1.5 py-0.5 text-[10.5px] font-bold text-brand">{capacityPct}% Full</span>
          {/if}
        </div>
        <div class="mt-3">
          <p class="m-0 font-public text-[27px] font-bold leading-none tabular-nums text-ink">{guestCount}</p>
          <p class="m-0 mt-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-secondary">Total Guests Registered</p>
          <p class="m-0 mt-1 text-[11px] text-ink-muted">
            {#if capacity > 0}
              Capacity: {capacity} • {seatsLeft} left
            {:else}
              Capacity: 0
            {/if}
          </p>
        </div>
      </div>

      <div class="flex min-w-[156px] shrink-0 snap-start flex-col justify-between rounded-[18px] border border-paper-border bg-paper p-3.5 sm:p-4 lg:min-w-0">
        <div class="flex items-start justify-between gap-2">
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-accent-green-soft text-accent-green" aria-hidden="true">
            <CheckCircle2 class="h-3.5 w-3.5" />
          </span>
          <span class="rounded-md bg-accent-green-soft px-1.5 py-0.5 text-[10.5px] font-bold text-accent-green">On Track</span>
        </div>
        <div class="mt-3">
          <p class="m-0 font-public text-[27px] font-bold leading-none tabular-nums text-ink">{checkInRate}%</p>
          <p class="m-0 mt-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-secondary">Checked-in Rate</p>
          <p class="m-0 mt-1 text-[11px] text-ink-muted">{checkedIn} of {guestCount} arrived</p>
        </div>
      </div>

      <div class="flex min-w-[156px] shrink-0 snap-start flex-col justify-between rounded-[18px] border border-paper-border bg-paper p-3.5 sm:p-4 lg:min-w-0">
        <div class="flex items-start justify-between gap-2">
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-accent-blue-soft text-accent-blue" aria-hidden="true">
            <Ticket class="h-3.5 w-3.5" />
          </span>
          {#if isPrivate}
            <a href={issueHref} class="rounded-md bg-accent-blue-soft px-1.5 py-0.5 text-[10.5px] font-bold text-accent-blue no-underline hover:bg-accent-blue-soft">+ Issue</a>
          {/if}
        </div>
        <div class="mt-3">
          <p class="m-0 font-public text-[27px] font-bold leading-none tabular-nums text-ink">{privateIssued}</p>
          <p class="m-0 mt-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-secondary">Private Issued</p>
          <p class="m-0 mt-1 text-[11px] text-ink-muted">Staff list &amp; patrons</p>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-3.5 lg:grid-cols-12 lg:gap-5">
      <section class="min-w-0 rounded-[20px] border border-paper-border bg-paper p-4 shadow-public-card sm:p-6 lg:col-span-7 lg:rounded-[24px]">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="m-0 font-display text-[16px] font-extrabold text-ink">Ticket Sales Summary</h3>
              {#if salesTypes.length > 0}
                <span class="rounded-md bg-paper-cream px-2 py-0.5 text-[11px] font-bold tabular-nums text-ink-body">
                  {tierSold} / {tierCapacity}
                </span>
              {/if}
            </div>
            <p class="m-0 mt-1 text-[12px] text-ink-secondary">
              {#if salesTypes.length === 0}
                {#if isPrivate}
                  Invite only. {countLabel(privateIssued, "invite", "invites")} generated.
                {:else}
                  No ticket types yet.
                {/if}
              {:else}
                {countLabel(salesTypes.length, "tier", "tiers")} • {countLabel(tierLeft, "ticket", "tickets")} remaining
              {/if}
            </p>
          </div>
          {#if salesTypes.length > 0}
            <div class="inline-flex rounded-[10px] bg-paper-cream p-0.5">
              <button
                type="button"
                class="cursor-pointer rounded-[8px] px-2.5 py-1 text-[11px] font-bold {sortKey === 'revenue'
                  ? 'bg-paper text-ink shadow-sm'
                  : 'bg-transparent text-ink-secondary'}"
                on:click={() => (sortKey = "revenue")}
              >
                By Revenue
              </button>
              <button
                type="button"
                class="cursor-pointer rounded-[8px] px-2.5 py-1 text-[11px] font-bold {sortKey === 'sold'
                  ? 'bg-paper text-ink shadow-sm'
                  : 'bg-transparent text-ink-secondary'}"
                on:click={() => (sortKey = "sold")}
              >
                By Sold
              </button>
            </div>
          {/if}
        </div>

        {#if salesTypes.length > 0}
          <div class="mt-4 space-y-3">
            {#each ranked as t (tierKey(t))}
              {@const sold = Number(t.sold) || 0}
              {@const quantity = Number(t.quantity) || 0}
              {@const left = Math.max(0, Number(t.remaining) || 0)}
              {@const free = !Number.isFinite(Number(t.price)) || Number(t.price) === 0}
              {@const revenue = (Number(t.price) || 0) * sold}
              {@const pct = quantity > 0 ? Math.min(100, Math.round((sold / quantity) * 100)) : 0}
              {@const color = tierColor(t)}
              <div class="rounded-[16px] border border-paper-border bg-paper-cream p-3.5 transition-all hover:border-ink-muted hover:bg-paper">
                <div class="flex items-center gap-2">
                  <span class="h-2.5 w-2.5 shrink-0 rounded-full" style="background-color: {color}" aria-hidden="true"></span>
                  <p class="m-0 min-w-0 flex-1 truncate text-[13px] font-bold text-ink sm:text-[13.5px]">{t.name || "Ticket"}</p>
                  <span class="shrink-0 rounded-md border border-paper-border bg-paper px-2 py-0.5 text-[10.5px] font-semibold text-ink-secondary">{unitPrice(t.price)}</span>
                  {#if tierKey(t) === topSellerKey}
                    <span class="shrink-0 rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand">Top Seller</span>
                  {/if}
                  {#if quantity > 0}
                    <span class="w-9 shrink-0 text-right text-[11px] font-bold tabular-nums text-ink-body">{pct}%</span>
                  {/if}
                </div>
                <div class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-paper-border">
                  <div class="h-full rounded-full" style="width: {pct}%; background-color: {color}"></div>
                </div>
                <div class="mt-2 flex items-center justify-between gap-2">
                  <p class="m-0 text-[11.5px] text-ink-secondary">{sold} / {quantity} {free ? "claimed" : "sold"} • {left} left</p>
                  <p class="m-0 font-display text-[13px] font-extrabold tabular-nums text-ink">{formatNle(revenue)}</p>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <section class="min-w-0 rounded-[20px] border border-paper-border bg-paper p-4 shadow-public-card sm:p-6 lg:col-span-5 lg:rounded-[24px]">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="m-0 font-display text-[16px] font-extrabold text-ink">Revenue Summary</h3>
            <p class="m-0 mt-1 text-[12px] text-ink-secondary">
              {countLabel(paidOrderCount, "paid order", "paid orders")} • {countLabel(compPasses, "comp pass", "comp passes")}
            </p>
          </div>
          <span class="shrink-0 rounded-md bg-accent-green-soft px-2 py-0.5 text-[10.5px] font-bold text-accent-green">Verified</span>
        </div>

        <div
          class="relative mt-4 overflow-hidden rounded-[18px] bg-slate-public p-4 text-white shadow-public-card sm:p-5"
        >
          <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand via-brand to-brand" aria-hidden="true"></div>
          <p class="m-0 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-400">Net expected proceeds</p>
          <div class="mt-2 flex flex-wrap items-end justify-between gap-2">
            <p class="m-0 font-display text-[28px] font-extrabold leading-none tabular-nums sm:text-[32px]">{formatNle(netProceeds)}</p>
            <span class="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[10.5px] font-bold text-accent-green">{formatPoints(payoutPoints)} Net</span>
          </div>
          <div class="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            {#if payoutBar > 0}
              <div class="h-full bg-accent-green" style="width: {payoutBar}%"></div>
            {/if}
            {#if feeBar > 0}
              <div class="h-full bg-white/30" style="width: {feeBar}%"></div>
            {/if}
          </div>
          <div class="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-300">
            <span>Your payout ({formatPoints(payoutPoints)})</span>
            <span>Platform fee ({platformFeeLabel})</span>
          </div>
        </div>

        <div class="mt-3.5 space-y-2.5 rounded-[16px] border border-paper-border bg-paper-cream p-3.5 text-[12.5px] sm:p-4">
          <div class="flex items-center justify-between gap-2">
            <span class="text-ink-body">Gross Ticket Sales</span>
            <span class="font-bold tabular-nums text-ink">{formatNle(totalRevenue)}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-ink-body">Platform Organiser Fee ({platformFeeLabel})</span>
            <span class="font-bold tabular-nums text-ink">− {formatNle(platformFee)}</span>
          </div>
          <div class="border-t border-dashed border-paper-border pt-3">
            <p class="m-0 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-body">Payment mix</p>
            {#if mixRows.length === 0}
              <p class="m-0 mt-2 text-[12px] text-ink-muted">No paid orders yet.</p>
            {:else}
              <div class="mt-2.5 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-paper-border">
                {#each mixRows as row (row.method)}
                  <div class="h-full rounded-full" style="flex: {row.amount} {row.amount} 0; background-color: {row.color}"></div>
                {/each}
              </div>
              <div class="mt-2.5 space-y-1.5">
                {#each mixRows as row (row.method)}
                  <div class="flex items-center justify-between gap-2 text-[11.5px]">
                    <span class="flex min-w-0 items-center gap-1.5">
                      <span class="h-2 w-2 shrink-0 rounded-full" style="background-color: {row.color}" aria-hidden="true"></span>
                      <span class="truncate text-ink">{row.label}</span>
                      <span class="shrink-0 text-ink-muted">({row.orders})</span>
                    </span>
                    <span class="flex shrink-0 items-center gap-2">
                      <span class="font-semibold tabular-nums text-ink">{formatNle(row.amount)}</span>
                      <span class="w-9 text-right font-bold tabular-nums text-ink-body">{row.pct}%</span>
                    </span>
                  </div>
                {/each}
              </div>
            {/if}
          </div>
        </div>

        <div
          class="mt-3.5 flex items-center justify-between gap-3 rounded-[14px] border px-3.5 py-3 {escrowUnlocked
            ? 'border-accent-green/30 bg-accent-green-soft'
            : 'border-brand/30 bg-brand-soft'}"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-paper {escrowUnlocked
                ? 'text-accent-green'
                : 'text-brand'}"
              aria-hidden="true"
            >
              {#if escrowUnlocked}
                <LockOpen class="h-3.5 w-3.5" />
              {:else}
                <Lock class="h-3.5 w-3.5" />
              {/if}
            </span>
            <div class="min-w-0">
              {#if escrowUnlocked}
                <p class="m-0 text-[12px] font-bold text-ink">Escrow unlocked</p>
                <p class="m-0 text-[11px] text-ink-secondary">Ticket money is available in your wallet.</p>
              {:else if releaseAt}
                <p class="m-0 text-[12px] font-bold text-ink">In Escrow • Unlocks {releaseAt}</p>
                <p class="m-0 text-[11px] text-ink-secondary">Available 24h after event end</p>
              {:else}
                <p class="m-0 text-[12px] font-bold text-ink">In Escrow</p>
                <p class="m-0 text-[11px] text-ink-secondary">Ticket money becomes available 24 hours after your event ends.</p>
              {/if}
            </div>
          </div>
          <a
            href="/dashboard/wallet"
            class="inline-flex shrink-0 items-center gap-1 rounded-[9px] border border-paper-border bg-paper px-2.5 py-1.5 text-[11px] font-bold text-ink no-underline hover:bg-brand hover:text-white"
          >
            Wallet
            <ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  </div>
{/if}
