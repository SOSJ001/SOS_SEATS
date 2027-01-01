<script>
  // @ts-nocheck
  /**
   * Event hub hero. Copy opens the share modal. Scanner and edit keep their routes.
   */
  import QrCode from "lucide-svelte/icons/qr-code";
  import Share2 from "lucide-svelte/icons/share-2";
  import Pencil from "lucide-svelte/icons/pencil";
  import Calendar from "lucide-svelte/icons/calendar";
  import { invalidateAll } from "$app/navigation";
  import EventCover from "$lib/components/event/EventCover.svelte";
  import EventHubSalesActions from "$lib/components/organizer/EventHubSalesActions.svelte";
  import StopSalesConfirmDialog from "$lib/components/organizer/StopSalesConfirmDialog.svelte";
  import PauseSalesConfirmDialog from "$lib/components/organizer/PauseSalesConfirmDialog.svelte";
  import ShareEventModal from "$lib/components/ShareEventModal.svelte";
  import { canShareEvent } from "$lib/components/organizer/events/mapOrganiserEvent.js";
  import { isEventOver } from "$lib/eventEnd";
  import { showToast } from "$lib/store";

  /** @type {any} */
  export let event = null;

  let shareOpen = false;
  let salesBusy = false;
  let stopConfirmOpen = false;
  let pauseConfirmOpen = false;

  $: dateVenueLine = (() => {
    const datePart = formatShortDate(event?.rawDate);
    const loc = event?.location || "Venue TBD";
    return datePart ? `${datePart} · ${loc}` : loc;
  })();

  $: canShare = canShareEvent(event);
  $: statusKey = String(event?.status || "draft").toLowerCase();
  $: salesState = String(event?.sales_state || "open").toLowerCase();
  $: over = isEventOver({
    date: event?.rawDate,
    time: event?.time,
    end_time: event?.end_time,
  });
  $: canBuy =
    statusKey === "published" &&
    salesState === "open" &&
    String(event?.event_visibility || "public") === "public" &&
    !over;
  $: liveSelling = canBuy;
  $: ended =
    statusKey === "cancelled" ||
    statusKey === "completed" ||
    ((statusKey === "published" || statusKey === "live") && over);
  $: pillLabel = liveSelling
    ? "Live • Selling"
    : ended
      ? "Ended"
      : salesState === "paused"
        ? "Paused"
        : salesState === "closed"
          ? "Sales closed"
          : statusKey === "live"
            ? "Live"
            : statusKey === "published"
              ? "Published"
              : "Draft";
  $: showSalesControls =
    (statusKey === "published" || statusKey === "live") && salesState !== "closed";
  $: scannerHref = event?.id ? `/dashboard/scanner/${event.id}` : "/dashboard/scanner";
  $: editHref = event?.id
    ? `/dashboard/events/editEvent/${event.id}/step1`
    : "/dashboard/events";

  function formatShortDate(raw) {
    if (!raw) return "";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function requestSalesChange(next) {
    if (next === "closed") {
      if (salesBusy || ended) return;
      stopConfirmOpen = true;
      return;
    }
    if (next === "paused") {
      if (salesBusy || ended) return;
      pauseConfirmOpen = true;
      return;
    }
    setSalesState(next);
  }

  function cancelPauseSales() {
    if (salesBusy) return;
    pauseConfirmOpen = false;
  }

  async function confirmPauseSales() {
    const paused = await setSalesState("paused");
    if (paused) pauseConfirmOpen = false;
  }

  function cancelStopSales() {
    if (salesBusy) return;
    stopConfirmOpen = false;
  }

  async function confirmStopSales() {
    const closed = await setSalesState("closed");
    if (closed) stopConfirmOpen = false;
  }

  async function setSalesState(next) {
    if (!event?.id || salesBusy || ended) return false;
    salesBusy = true;
    try {
      const res = await fetch(`/api/events/${event.id}/sales-state`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sales_state: next }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.success) {
        showToast("error", "Could not update sales", body.error || "Please try again.");
        return false;
      }
      await invalidateAll();
      return true;
    } catch {
      showToast("error", "Could not update sales", "Please try again.");
      return false;
    } finally {
      salesBusy = false;
    }
  }
</script>

{#if event}
  <div class="lg:hidden">
    <div
      class="relative -mx-4 -mt-6 h-[200px] overflow-hidden bg-slate-public md:-mx-8 md:-mt-8"
    >
      <EventCover
        src={event.image}
        alt=""
        tone="dark"
        fill
        loading="eager"
      />
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-public via-slate-public/45 to-transparent"
        aria-hidden="true"
      ></div>
      <span
        class="absolute left-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-white"
      >
        {#if liveSelling}
          <span class="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75"></span>
            <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-white"></span>
          </span>
        {/if}
        {pillLabel}
      </span>
      <div class="absolute inset-x-0 bottom-0 z-10 px-3.5 pb-4">
        <h2 class="m-0 truncate font-display text-[19px] font-extrabold text-white">
          {event.title || "Untitled event"}
        </h2>
        <p class="m-0 mt-1 truncate text-[12px] font-medium text-white/80">
          {dateVenueLine}
        </p>
      </div>
    </div>

    <div class="relative z-10 -mt-2.5 px-3.5">
      <div
        class="flex flex-col gap-2 rounded-[18px] border border-paper-border bg-paper p-2.5 shadow-public-card"
      >
        <div class="flex items-center gap-2">
          <a
            href={scannerHref}
            class="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-[12px] bg-slate-public px-3 text-[12.5px] font-bold text-white no-underline hover:bg-slate-chip font-display"
          >
            <QrCode class="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span class="truncate">Door Scanner</span>
          </a>
          {#if canShare}
            <button
              type="button"
              class="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-paper-border bg-paper text-ink hover:bg-paper-cream"
              aria-label="Copy event link"
              on:click={() => (shareOpen = true)}
            >
              <Share2 class="h-4 w-4 text-brand" aria-hidden="true" />
            </button>
          {/if}
          <a
            href={editHref}
            class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-brand text-white no-underline hover:brightness-95"
            aria-label="Edit event"
          >
            <Pencil class="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
        {#if showSalesControls}
          <EventHubSalesActions
            {salesState}
            busy={salesBusy}
            {ended}
            layout="stretch"
            onChange={requestSalesChange}
          />
        {/if}
      </div>
    </div>
  </div>

  <div
    class="hidden items-center gap-6 rounded-[24px] border border-paper-border bg-paper p-5 shadow-public-card lg:flex"
  >
    <div class="relative aspect-[16/9] w-[290px] shrink-0 overflow-hidden rounded-[18px] bg-slate-public">
      <EventCover
        src={event.image}
        alt=""
        tone="dark"
        fill
        loading="eager"
      />
      <span
        class="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md"
      >
        {#if liveSelling}
          <span class="relative flex h-1.5 w-1.5" aria-hidden="true">
            <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-green opacity-75"></span>
            <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-green"></span>
          </span>
        {/if}
        {pillLabel}
      </span>
    </div>

    <div class="min-w-0 flex-1">
      <h2 class="m-0 truncate font-display text-[23px] font-extrabold tracking-[-0.02em] text-ink">
        {event.title || "Untitled event"}
      </h2>
      <p
        class="mt-2.5 inline-flex max-w-full items-center gap-2 rounded-xl border border-brand/30 bg-brand-soft px-3.5 py-1.5 text-[12.5px] font-medium text-ink-body"
      >
        <Calendar class="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
        <span class="truncate">{dateVenueLine}</span>
      </p>
      <div class="mt-4 flex flex-wrap items-center gap-2.5">
        <a
          href={scannerHref}
          class="inline-flex h-10 items-center gap-2 rounded-[12px] bg-slate-public px-4 text-[12.5px] font-bold text-white no-underline hover:bg-slate-chip font-display"
        >
          <QrCode class="h-4 w-4 text-brand" aria-hidden="true" />
          Door Scanner
        </a>
        {#if canShare}
          <button
            type="button"
            class="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[12px] border border-paper-border bg-paper px-4 text-[12.5px] font-semibold text-ink hover:bg-paper-cream"
            on:click={() => (shareOpen = true)}
          >
            <Share2 class="h-4 w-4 text-brand" aria-hidden="true" />
            Copy event link
          </button>
        {/if}
        <a
          href={editHref}
          class="inline-flex h-10 items-center gap-2 rounded-[12px] bg-brand px-4 text-[12.5px] font-bold text-white no-underline hover:brightness-95 font-display"
        >
          <Pencil class="h-4 w-4" aria-hidden="true" />
          Edit event
        </a>
        {#if showSalesControls}
          <span class="mx-0.5 hidden h-6 w-px bg-paper-border xl:block" aria-hidden="true"></span>
          <EventHubSalesActions
            {salesState}
            busy={salesBusy}
            {ended}
            onChange={requestSalesChange}
          />
        {/if}
      </div>
    </div>
  </div>

  <ShareEventModal {event} isOpen={shareOpen} on:close={() => (shareOpen = false)} />
  <StopSalesConfirmDialog
    bind:open={stopConfirmOpen}
    busy={salesBusy}
    on:cancel={cancelStopSales}
    on:confirm={confirmStopSales}
  />
  <PauseSalesConfirmDialog
    bind:open={pauseConfirmOpen}
    busy={salesBusy}
    on:cancel={cancelPauseSales}
    on:confirm={confirmPauseSales}
  />
{/if}
