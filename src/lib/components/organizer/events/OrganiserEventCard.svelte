<script>
  // @ts-nocheck
  /**
   * Organiser event card. Shared by the events catalog and the dashboard recent row.
   */
  import Calendar from "lucide-svelte/icons/calendar";
  import MapPin from "lucide-svelte/icons/map-pin";
  import Eye from "lucide-svelte/icons/eye";
  import Lock from "lucide-svelte/icons/lock";
  import EventPoster from "./EventPoster.svelte";
  import EventCardMenu from "./EventCardMenu.svelte";
  import { canShareEvent, coverStatus } from "./mapOrganiserEvent.js";

  /**
   * @type {{ id: string | number, title: string, date: string, location?: string | null,
   *   image?: string | null, status: string, ticketsSold: number, capacity: number,
   *   revenueValue: number, priceLabel?: string, isPrivate?: boolean,
   *   dbStatus?: string, event_visibility?: string }}
   */
  export let event;

  $: normalizedStatus = event.status?.toLowerCase() || "draft";
  $: status = coverStatus(normalizedStatus);
  $: canShare = canShareEvent(event);
  $: isDraft = normalizedStatus === "draft";
  $: hasCapacity = event.capacity > 0;
  $: pctRaw = hasCapacity ? (event.ticketsSold / event.capacity) * 100 : 0;
  $: pctClamped = Math.min(100, Math.max(0, pctRaw));
  $: pctRounded = Math.round(pctRaw);
  $: revenueLabel = `NLe ${(event.revenueValue || 0).toLocaleString()}`;
  $: editLabel = isDraft ? "Continue" : "Edit";
</script>

<article
  class="group flex min-w-0 flex-col rounded-[20px] border border-[#ECE9E2] bg-white shadow-[0_4px_18px_-6px_rgba(15,23,42,0.06)] transition-all hover:border-[#CBD5E1] hover:shadow-[0_14px_30px_-10px_rgba(15,23,42,0.12)]"
>
  <div class="relative">
    <EventPoster
      src={event.image}
      title={event.title}
      zoom
      class="aspect-[16/8.5] w-full rounded-t-[20px]"
    />

    {#if event.isPrivate || event.priceLabel}
      <span
        class="absolute left-2.5 top-2.5 z-10 inline-flex max-w-[70%] items-center gap-1 truncate rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md sm:text-[10.5px]"
      >
        {#if event.isPrivate}
          <Lock class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Private
        {:else}
          {event.priceLabel}
        {/if}
      </span>
    {/if}

    <span
      class="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold sm:text-[10.5px] {status.pill}"
    >
      {#if status.pulse}
        <span class="relative flex h-1.5 w-1.5">
          <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75"></span>
          <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-white"></span>
        </span>
      {/if}
      {status.label}
    </span>
  </div>

  <div class="flex min-w-0 flex-1 flex-col justify-between p-3.5 sm:p-4">
    <div class="flex min-w-0 flex-col gap-1">
      <h3
        class="m-0 truncate font-display text-[15.5px] font-extrabold text-[#0F172A] group-hover:text-brand sm:text-[16.5px]"
      >
        {event.title}
      </h3>
      <p class="m-0 flex min-w-0 items-center gap-1.5 truncate text-[11.5px] text-[#64748B] sm:text-[12px]">
        <Calendar class="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
        <span class="shrink-0">{event.date}</span>
        {#if event.location}
          <MapPin class="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span class="truncate">{event.location}</span>
        {/if}
      </p>
    </div>

    <div class="mt-3 rounded-[14px] border border-[#ECE9E2] bg-[#FAF9F6] p-2.5 sm:p-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10.5px] font-bold uppercase tracking-wider text-[#94A3B8]">
          Total revenue
        </span>
        <span class="font-display text-[13.5px] font-extrabold tabular-nums text-brand sm:text-[14px]">
          {revenueLabel}
        </span>
      </div>
      {#if hasCapacity}
        <div class="mt-2 flex items-center justify-between gap-2 text-[12px]">
          <span class="font-semibold text-[#64748B]">Tickets sold</span>
          <span class="flex items-center gap-1.5 tabular-nums">
            <span class="font-semibold text-[#0F172A]">
              {event.ticketsSold.toLocaleString()}
              <span class="font-medium text-[#64748B]">/ {event.capacity.toLocaleString()}</span>
            </span>
            <span class="rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-bold text-brand">
              {pctRounded}%
            </span>
          </span>
        </div>
        <div
          class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E8E5DD]"
          role="progressbar"
          aria-label="Tickets sold"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={pctRounded}
        >
          <div class="h-full rounded-full bg-brand" style="width: {pctClamped}%"></div>
        </div>
      {:else}
        <div class="mt-2 flex items-center justify-between text-[12px]">
          <span class="font-semibold text-[#64748B]">Tickets sold</span>
          <span class="font-semibold tabular-nums text-[#0F172A]">
            {event.ticketsSold.toLocaleString()} sold
          </span>
        </div>
      {/if}
    </div>

    <div class="relative mt-3 flex items-center gap-1.5 border-t border-[#F1F5F9] pt-3 sm:gap-2">
      <a
        href="/dashboard/events/editEvent/{event.id}/step1"
        class="inline-flex h-[38px] min-w-0 flex-1 items-center justify-center rounded-[11px] bg-brand px-2.5 font-display text-[12px] font-bold text-white no-underline hover:brightness-95 sm:text-[12.5px]"
      >
        {editLabel}
      </a>
      <a
        href="/dashboard/events/eventDetails?id={event.id}"
        class="inline-flex h-[38px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[11px] border border-[#E2E8F0] bg-white px-2.5 text-[12px] font-semibold text-[#0F172A] no-underline hover:bg-[#FAF9F6] sm:text-[12.5px]"
      >
        <Eye class="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
        View
      </a>
      <EventCardMenu {event} {canShare} />
    </div>
  </div>
</article>
