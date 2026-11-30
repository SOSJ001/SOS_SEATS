<script>
  // @ts-nocheck
  /**
   * Organiser event card (HI-FI 55:965 desktop, 4:651 mobile).
   * Mobile-first layout: full-width title, dedicated revenue strip,
   * compact progress bar, and 44px touch-friendly action row.
   */
  import { createEventDispatcher } from "svelte";
  import Calendar from "lucide-svelte/icons/calendar";
  import MapPin from "lucide-svelte/icons/map-pin";
  import Pencil from "lucide-svelte/icons/pencil";
  import Eye from "lucide-svelte/icons/eye";
  import EventCover from "$lib/components/event/EventCover.svelte";
  import EventCardMenu from "./EventCardMenu.svelte";
  import { canShareEvent } from "./mapOrganiserEvent.js";

  /**
   * @type {{ id: string | number, title: string, date: string, location?: string | null,
   *   image?: string | null, status: string, ticketsSold: number, capacity: number,
   *   revenueValue: number }}
   */
  export let event;
  export let organiserName = "";

  const dispatch = createEventDispatcher();

  const STATUS = {
    published: {
      label: "Active",
      pillCls: "text-emerald-700",
      dotCls: "bg-emerald-500",
      pulse: true,
    },
    live: {
      label: "Active",
      pillCls: "text-emerald-700",
      dotCls: "bg-emerald-500",
      pulse: true,
    },
    draft: {
      label: "Draft",
      pillCls: "text-amber-700",
      dotCls: "bg-amber-500",
      pulse: false,
    },
    cancelled: {
      label: "Cancelled",
      pillCls: "text-rose-700",
      dotCls: "bg-rose-500",
      pulse: false,
    },
    completed: {
      label: "Ended",
      pillCls: "text-ink-secondary",
      dotCls: "bg-ink-secondary/60",
      pulse: false,
    },
  };

  $: normalizedStatus = event.status?.toLowerCase() || "draft";
  $: status = STATUS[normalizedStatus] || STATUS.draft;
  $: canShare = canShareEvent(event);
  $: canPublish = normalizedStatus === "draft";
  $: hasCapacity = event.capacity > 0;
  $: pctRaw = hasCapacity ? (event.ticketsSold / event.capacity) * 100 : 0;
  $: pctClamped = Math.min(100, Math.max(0, pctRaw));
  $: pctRounded = Math.round(pctRaw);
  $: revenueLabel = `NLe ${(event.revenueValue || 0).toLocaleString()}`;
</script>

<article
  class="group flex flex-col rounded-2xl border border-paper-border bg-white shadow-[0_2px_10px_-3px_rgba(18,4,28,0.06)] transition-all duration-200 hover:border-brand/40 lg:bg-[#fff7f2]/55"
>
  <div class="relative h-36 shrink-0 overflow-hidden rounded-t-2xl bg-[#16110e] sm:h-44">
    <div class="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]">
      <EventCover src={event.image} alt={event.title} fill tone="light" />
    </div>
    <div
      class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/20"
      aria-hidden="true"
    ></div>

    <span
      class="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold tracking-wide shadow-sm backdrop-blur-md ring-1 ring-black/5 {status.pillCls}"
    >
      <span class="relative flex size-2">
        {#if status.pulse}
          <span
            class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
          ></span>
        {/if}
        <span class="relative inline-flex size-2 rounded-full {status.dotCls}"></span>
      </span>
      {status.label}
    </span>

    {#if organiserName}
      <span
        class="absolute bottom-2.5 left-3 z-10 rounded-md bg-black/50 px-2 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-sm"
      >
        by {organiserName}
      </span>
    {/if}
  </div>

  <div class="flex flex-1 flex-col gap-3 p-3.5 sm:p-4">
    <div class="flex flex-col gap-1">
      <h3
        class="m-0 line-clamp-2 font-display text-[17px] font-extrabold leading-snug tracking-tight text-ink sm:text-[18px]"
      >
        {event.title}
      </h3>

      <div class="flex items-center gap-2 text-[12px] text-ink-secondary">
        <span class="inline-flex shrink-0 items-center gap-1 font-medium text-ink/85">
          <Calendar class="size-3.5 shrink-0 text-brand/85" aria-hidden="true" />
          {event.date}
        </span>
        {#if event.location}
          <span class="text-paper-border" aria-hidden="true">•</span>
          <span class="inline-flex min-w-0 items-center gap-1">
            <MapPin class="size-3.5 shrink-0 text-brand/85" aria-hidden="true" />
            <span class="truncate">{event.location}</span>
          </span>
        {/if}
      </div>
    </div>

    <div
      class="flex flex-col gap-2.5 rounded-xl border border-paper-border/85 bg-paper-cream p-3"
    >
      <div class="flex items-center justify-between gap-2 border-b border-paper-border/70 pb-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
          Total Revenue
        </span>
        <span class="font-display text-[15px] font-extrabold tabular-nums text-brand">
          {revenueLabel}
        </span>
      </div>

      {#if hasCapacity}
        <div class="flex flex-col gap-1.5">
          <div class="flex items-baseline justify-between gap-2 text-[12px]">
            <span class="font-semibold text-ink-secondary">Tickets sold</span>
            <div class="flex items-baseline gap-1.5 tabular-nums">
              <span class="font-display text-[13px] font-extrabold text-ink">
                {event.ticketsSold.toLocaleString()}<span class="font-medium text-ink-secondary">
                  / {event.capacity.toLocaleString()}
                </span>
              </span>
              <span
                class="rounded bg-brand/10 px-1.5 py-0.5 text-[10px] font-extrabold text-brand"
              >
                {pctRounded}%
              </span>
            </div>
          </div>

          <div
            class="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.08]"
            role="progressbar"
            aria-label="Tickets sold"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={pctRounded}
          >
            <div
              class="h-full rounded-full bg-brand transition-all duration-300"
              style="width: {pctClamped}%"
            ></div>
          </div>
        </div>
      {:else}
        <div class="flex items-center justify-between text-[12px]">
          <span class="font-semibold text-ink-secondary">Tickets sold</span>
          <span class="font-display text-[13px] font-extrabold tabular-nums text-brand">
            {event.ticketsSold.toLocaleString()} sold
          </span>
        </div>
      {/if}
    </div>

    <div class="mt-auto flex items-center gap-2">
      <a
        href="/dashboard/events/editEvent/{event.id}/step1"
        class="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-3.5 text-[13px] font-extrabold text-white no-underline shadow-sm transition-all hover:opacity-95 active:scale-[0.99] lg:h-10"
      >
        <Pencil class="size-3.5 shrink-0" aria-hidden="true" />
        Edit
      </a>

      <a
        href="/dashboard/events/eventDetails?id={event.id}"
        class="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-paper-border bg-white px-3.5 text-[13px] font-extrabold text-ink no-underline transition-colors hover:border-brand/45 hover:bg-paper-cream lg:h-10"
      >
        <Eye class="size-3.5 shrink-0 text-ink-secondary" aria-hidden="true" />
        View
      </a>

      {#if canShare || canPublish}
        <EventCardMenu
          eventId={event.id}
          eventTitle={event.title}
          {canPublish}
          {canShare}
          triggerClass="size-11 lg:size-10 rounded-xl border-paper-border bg-white hover:border-brand/45 hover:bg-paper-cream"
          on:share={() => dispatch("share")}
        />
      {/if}
    </div>
  </div>
</article>
