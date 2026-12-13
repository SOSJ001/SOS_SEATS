<script>
  // @ts-nocheck
  /** Generate tab: Pass Studio. Quantity and payment routes are unchanged. */
  import { goto } from "$app/navigation";
  import Minus from "lucide-svelte/icons/minus";
  import Plus from "lucide-svelte/icons/plus";
  import Ticket from "lucide-svelte/icons/ticket";
  import Wallet from "lucide-svelte/icons/wallet";
  import Smartphone from "lucide-svelte/icons/smartphone";
  import QrCode from "lucide-svelte/icons/qr-code";
  import Lock from "lucide-svelte/icons/lock";
  import Check from "lucide-svelte/icons/check";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import EntryQrOverlay from "./EntryQrOverlay.svelte";
  import TicketLivePreview from "./TicketLivePreview.svelte";
  import { initialsFromName } from "$lib/components/authed/authedLogout.js";
  import { ticketPreviewLayout } from "$lib/client/ticketLayout";
  import {
    PRIVATE_ISSUE_FEE_NLE,
    PRIVATE_ISSUE_MAX_QTY,
    privateIssueChargeCents,
    privateIssueFeeTotal,
  } from "$lib/privateIssueLimits";

  /** @type {any} */
  export let event = null;
  export let walletBalance = 0;

  const PRESETS = [5, 15, 25, 50];

  let qty = 1;
  /** @type {"wallet" | "mobile_money"} */
  let method = "wallet";
  let qrOpen = false;
  /** @type {any} */
  let qrGuest = null;

  $: gatewayTotal = privateIssueFeeTotal(qty);
  $: chargeTotal = privateIssueChargeCents(qty) / 100;
  $: dueTotal = method === "mobile_money" ? chargeTotal : gatewayTotal;
  $: passWord = qty === 1 ? "pass" : "passes";
  $: buttonLabel =
    method === "mobile_money" ? `Pay ${qty} ${passWord}` : `Review ${qty} ${passWord}`;
  $: payHint =
    method === "mobile_money" ? "Phone on next screen" : "Instant balance deduction";

  $: previewLayout = ticketPreviewLayout(event?.ticketDesignConfig);
  $: previewTicketTypes = [{ name: "Private Invite" }];
  $: previewTicketNumber =
    qty === 1 ? "SOS-PASS-0001" : `SOS-PASS-x${qty}`;

  $: privateGuests = (event?.guests || []).filter((g) => {
    const s = String(g.status || "").toLowerCase();
    const t = String(g.ticketType || "").toLowerCase();
    return (
      s === "issued" ||
      t === "private invite" ||
      g.specialRequirements === "private_issue"
    );
  });
  $: recent = [...privateGuests]
    .sort((a, b) => {
      const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return db - da;
    })
    .slice(0, 3);

  $: issuedToday = privateGuests.filter((g) => {
    if (!g.createdAt) return false;
    const d = new Date(g.createdAt);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  }).length;

  $: issuedWeek = privateGuests.filter((g) => {
    if (!g.createdAt) return false;
    const d = new Date(g.createdAt).getTime();
    const weekAgo = Date.now() - 7 * 86400000;
    return d >= weekAgo;
  }).length;

  function setQty(n) {
    qty = Math.min(PRIVATE_ISSUE_MAX_QTY, Math.max(1, n));
  }

  function dec() {
    setQty(qty - 1);
  }
  function inc() {
    setQty(qty + 1);
  }

  function onQtyInput(e) {
    const v = e.currentTarget.value;
    if (v === "" || v === null) return;
    const n = parseInt(v, 10);
    if (!Number.isFinite(n)) return;
    setQty(n);
  }

  function onQtyBlur(e) {
    const n = parseInt(e.currentTarget.value, 10);
    setQty(Number.isFinite(n) ? n : 1);
    e.currentTarget.value = String(qty);
  }

  function guestsHref() {
    return `/dashboard/events/eventDetails?id=${event.id}&tab=guests`;
  }

  function formatNle(amount) {
    const n = Number(amount);
    if (!Number.isFinite(n)) return "0.00";
    return n.toFixed(2);
  }

  function formatWhen(iso) {
    if (!iso) return "Not dated";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Not dated";
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
    if (sameDay) return `Today, ${time}`;
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    if (d.toDateString() === yest.toDateString()) return `Yesterday, ${time}`;
    return (
      d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
      `, ${time}`
    );
  }

  function isPending(guest) {
    return String(guest?.status || "").toLowerCase() === "pending";
  }

  function showQr(guest) {
    if (!guest?.qrToken) return;
    qrGuest = guest;
    qrOpen = true;
  }

  function submit() {
    if (!event?.id) return;
    if (method === "mobile_money") {
      goto(
        `/dashboard/events/eventDetails/pay-now?id=${event.id}&qty=${qty}`
      );
      return;
    }
    goto(
      `/dashboard/events/eventDetails/confirm-issue?id=${event.id}&qty=${qty}`
    );
  }
</script>

{#if event}
  <div
    class="mx-auto flex w-full max-w-[1220px] flex-col gap-3.5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-5"
  >
    <section
      class="overflow-hidden rounded-[26px] border border-paper-border bg-paper shadow-public-card lg:col-span-7"
    >
      <div class="border-b border-paper-border bg-paper-cream p-4 sm:p-6">
        <div class="flex items-start justify-between gap-3">
          <div class="flex min-w-0 items-start gap-2.5">
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Ticket class="h-4 w-4" />
            </span>
            <div class="min-w-0">
              <h2 class="m-0 font-display text-[14px] font-extrabold text-ink">
                Pass Studio
              </h2>
              <p class="m-0 mt-0.5 text-[12px] leading-snug text-ink-secondary">
                Each pass is added as a Private Invite on your guest list.
              </p>
            </div>
          </div>
          <span
            class="shrink-0 rounded-full border border-paper-border bg-paper px-2.5 py-1 text-[10.5px] font-bold text-ink-body"
          >
            Max {PRIVATE_ISSUE_MAX_QTY} / batch
          </span>
        </div>

        <div class="mt-4 flex w-full justify-center overflow-x-auto">
          <TicketLivePreview
            layout={previewLayout}
            eventName={event.title || "Event"}
            eventDate={event.rawDate || event.date || ""}
            eventTime={event.time || ""}
            eventLocation={event.location || ""}
            ticketTypes={previewTicketTypes}
            ticketNumber={previewTicketNumber}
          />
        </div>
      </div>

      <div class="space-y-5 p-4 sm:p-6">
        <div>
          <div class="flex items-start justify-between gap-3">
            <p class="m-0 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-secondary">
              Number of passes
            </p>
            <p class="m-0 text-right text-[12px] font-semibold tabular-nums text-ink-body">
              {qty} × NLe {formatNle(PRIVATE_ISSUE_FEE_NLE)} gateway fee
            </p>
          </div>

          <div class="mt-3 space-y-2.5 rounded-2xl border border-paper-border bg-paper-cream p-2.5">
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="m-0 text-[13px] font-bold text-ink">Batch quantity</p>
                <p class="m-0 text-[11px] text-ink-muted">
                  Max {PRIVATE_ISSUE_MAX_QTY} per batch
                </p>
              </div>
              <div
                class="inline-flex shrink-0 items-center gap-1 rounded-xl border border-paper-border bg-paper p-1 shadow-sm"
              >
                <button
                  type="button"
                  class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-paper text-ink"
                  on:click={dec}
                  aria-label="Decrease"
                >
                  <Minus class="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min="1"
                  max={PRIVATE_ISSUE_MAX_QTY}
                  inputmode="numeric"
                  value={qty}
                  on:input={onQtyInput}
                  on:blur={onQtyBlur}
                  aria-label="Number of passes"
                  class="h-8 w-12 border-0 bg-paper text-center font-public text-[15px] font-bold tabular-nums text-ink outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-brand text-white hover:brightness-95"
                  on:click={inc}
                  aria-label="Increase"
                >
                  <Plus class="h-4 w-4" />
                </button>
              </div>
            </div>

            <div class="grid grid-cols-4 gap-1.5 border-t border-paper-border pt-2">
              {#each PRESETS as preset}
                <button
                  type="button"
                  class="h-9 cursor-pointer rounded-xl border-0 px-1 text-[12px] font-bold {qty === preset
                    ? 'bg-ink text-white'
                    : 'bg-paper text-ink-body'}"
                  on:click={() => setQty(preset)}
                >
                  {preset} passes
                </button>
              {/each}
            </div>
          </div>
        </div>

        <div class="space-y-2.5">
          <div class="flex items-start justify-between gap-3">
            <p class="m-0 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-secondary">
              Pay gateway fee with
            </p>
            <p class="m-0 text-right text-[12px] text-ink-secondary">{payHint}</p>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              class="flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-left {method === 'wallet'
                ? 'border-slate-public bg-slate-public text-white shadow-public-card'
                : 'border-paper-border bg-paper text-ink'}"
              on:click={() => (method = "wallet")}
            >
              <span
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl {method === 'wallet'
                  ? 'bg-white/15 text-white'
                  : 'bg-paper-cream text-ink-secondary'}"
                aria-hidden="true"
              >
                <Wallet class="h-4 w-4" />
              </span>
              <span class="min-w-0">
                <span class="block text-[13px] font-bold">Wallet</span>
                <span
                  class="block truncate text-[11px] tabular-nums {method === 'wallet'
                    ? 'text-slate-300'
                    : 'text-ink-secondary'}"
                >
                  NLe {formatNle(walletBalance)}
                </span>
              </span>
            </button>
            <button
              type="button"
              class="flex cursor-pointer items-center gap-2 rounded-xl border p-3 text-left {method === 'mobile_money'
                ? 'border-slate-public bg-slate-public text-white shadow-public-card'
                : 'border-paper-border bg-paper text-ink'}"
              on:click={() => (method = "mobile_money")}
            >
              <span
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl {method === 'mobile_money'
                  ? 'bg-white/15 text-white'
                  : 'bg-paper-cream text-ink-secondary'}"
                aria-hidden="true"
              >
                <Smartphone class="h-4 w-4" />
              </span>
              <span class="min-w-0">
                <span class="block text-[13px] font-bold">Mobile Money</span>
                <span
                  class="block text-[11px] {method === 'mobile_money'
                    ? 'text-slate-300'
                    : 'text-ink-secondary'}"
                >
                  Phone on next screen
                </span>
              </span>
            </button>
          </div>

          <button
            type="button"
            class="flex h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] border-0 bg-brand px-3 text-white shadow-sm hover:brightness-95 sm:h-14 sm:px-4"
            on:click={submit}
          >
            <span class="flex min-w-0 items-center gap-2">
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/15"
                aria-hidden="true"
              >
                <Lock class="h-3.5 w-3.5" />
              </span>
              <span class="truncate text-[14px] font-bold sm:text-[15px]">{buttonLabel}</span>
            </span>
            <span
              class="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-slate-public/25 px-3 py-1.5 font-public text-[13px] font-extrabold tabular-nums"
            >
              NLe {formatNle(dueTotal)}
              <ArrowRight class="h-3.5 w-3.5" />
            </span>
          </button>
        </div>
      </div>
    </section>

    <div class="space-y-4 lg:col-span-5">
      <div class="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        <div class="rounded-[18px] border border-paper-border bg-paper p-3.5 sm:p-4">
          <div class="flex items-start justify-between gap-2">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-[9px] bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Ticket class="h-3.5 w-3.5" />
            </span>
            <span class="rounded-md bg-brand-soft px-1.5 py-0.5 text-[10.5px] font-bold text-brand">
              Today
            </span>
          </div>
          <p class="m-0 mt-3 font-public text-2xl font-bold leading-none tabular-nums text-ink sm:text-[28px]">
            {issuedToday}
          </p>
          <p class="m-0 mt-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-secondary">
            Issued today
          </p>
          <p class="m-0 mt-1 text-[11px] text-ink-muted">Synced to roster</p>
        </div>
        <div class="rounded-[18px] border border-paper-border bg-paper p-3.5 sm:p-4">
          <div class="flex items-start justify-between gap-2">
            <span
              class="flex h-7 w-7 items-center justify-center rounded-[9px] bg-accent-green-soft text-accent-green"
              aria-hidden="true"
            >
              <Check class="h-3.5 w-3.5" />
            </span>
            <span class="rounded-md bg-accent-green-soft px-1.5 py-0.5 text-[10.5px] font-bold text-accent-green">
              7 Days
            </span>
          </div>
          <p class="m-0 mt-3 font-public text-2xl font-bold leading-none tabular-nums text-ink sm:text-[28px]">
            {issuedWeek}
          </p>
          <p class="m-0 mt-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-secondary">
            Issued this week
          </p>
          <p class="m-0 mt-1 text-[11px] text-ink-muted">Complimentary passes</p>
        </div>
      </div>

      <section class="space-y-3.5 rounded-[24px] border border-paper-border bg-paper p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3 class="m-0 font-display text-[16px] font-extrabold text-ink">
              Recently issued
            </h3>
            <p class="m-0 mt-0.5 text-[12px] text-ink-secondary">Open a pass to view its QR.</p>
          </div>
          <a
            href={guestsHref()}
            class="inline-flex shrink-0 items-center gap-1 text-[13px] font-bold text-brand no-underline hover:underline"
          >
            View all
            <ArrowRight class="h-3.5 w-3.5" />
          </a>
        </div>

        {#if recent.length === 0}
          <p class="m-0 text-[13px] text-ink-secondary">No private tickets yet.</p>
        {:else}
          <ul class="m-0 flex list-none flex-col p-0">
            {#each recent as guest, i (guest.id || i)}
              <li class="flex items-center gap-2.5 border-t border-paper-border py-3 first:border-t-0">
                <span
                  class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand"
                >
                  {initialsFromName(guest.name)}
                </span>
                <div class="min-w-0 flex-1">
                  <p class="m-0 truncate text-[14px] font-bold text-ink">
                    {guest.name || "Guest"}
                  </p>
                  <p class="m-0 text-[12px] text-ink-muted">{formatWhen(guest.createdAt)}</p>
                </div>
                <span
                  class="shrink-0 rounded-md px-2 py-1 text-[10px] font-bold {isPending(guest)
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-accent-green-soft text-accent-green'}"
                >
                  {isPending(guest) ? "Pending" : "Issued"}
                </span>
                {#if guest.qrToken}
                  <button
                    type="button"
                    class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-paper-border bg-paper text-brand"
                    aria-label="Show QR"
                    on:click={() => showQr(guest)}
                  >
                    <QrCode class="h-4 w-4" />
                  </button>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>
  </div>

  <EntryQrOverlay bind:open={qrOpen} {event} guest={qrGuest} />
{/if}
