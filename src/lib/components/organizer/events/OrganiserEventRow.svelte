<script>
  // @ts-nocheck
  /**
   * Compact organiser event row for the events list view.
   */
  import Calendar from "lucide-svelte/icons/calendar";
  import MapPin from "lucide-svelte/icons/map-pin";
  import Eye from "lucide-svelte/icons/eye";
  import EventPoster from "./EventPoster.svelte";
  import EventCardMenu from "./EventCardMenu.svelte";
  import { canShareEvent, coverStatus } from "./mapOrganiserEvent.js";

  /**
   * @type {{ id: string | number, title: string, date: string, location?: string | null,
   *   image?: string | null, status: string, ticketsSold: number, capacity: number,
   *   revenueValue: number, isPrivate?: boolean, dbStatus?: string, event_visibility?: string }}
   */
  export let event;

  $: normalizedStatus = event.status?.toLowerCase() || "draft";
  $: status = coverStatus(normalizedStatus);
  $: canShare = canShareEvent(event);
  $: isDraft = normalizedStatus === "draft";
  $: revenueLabel = `NLe ${(event.revenueValue || 0).toLocaleString()}`;
  $: soldLabel =
    event.capacity > 0
      ? `${event.ticketsSold.toLocaleString()} / ${event.capacity.toLocaleString()} sold`
      : `${event.ticketsSold.toLocaleString()} sold`;
  $: editLabel = isDraft ? "Continue" : "Edit";
</script>

<article
  class="flex flex-col justify-between gap-3 rounded-[18px] border border-[#ECE9E2] bg-white p-3.5 sm:flex-row sm:items-center sm:gap-4"
>
  <div class="flex min-w-0 items-center gap-3">
    <EventPoster
      src={event.image}
      title={event.title}
      class="h-14 w-14 shrink-0 rounded-xl sm:h-16 sm:w-16"
    />
    <div class="min-w-0">
      <div class="flex min-w-0 flex-wrap items-center gap-1.5">
        <h3 class="m-0 truncate font-display text-[15px] font-extrabold text-[#0F172A]">
          {event.title}
        </h3>
        <span class="rounded-full px-2 py-0.5 text-[10px] font-bold {status.pill}">{status.label}</span>
        <span class="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
          {event.isPrivate ? "Private" : "Public"}
        </span>
      </div>
      <p class="m-0 mt-1 flex min-w-0 items-center gap-1.5 truncate text-[12px] text-[#64748B]">
        <Calendar class="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
        <span class="shrink-0">{event.date}</span>
        {#if event.location}
          <MapPin class="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span class="truncate">{event.location}</span>
        {/if}
      </p>
      <p class="m-0 mt-1 truncate text-[12px] font-semibold tabular-nums text-[#0F172A]">
        <span class="text-brand">{revenueLabel}</span>
        <span class="font-medium text-[#64748B]"> · {soldLabel}</span>
      </p>
    </div>
  </div>

  <div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
    <a
      href="/dashboard/events/editEvent/{event.id}/step1"
      class="inline-flex h-[38px] min-w-0 flex-1 items-center justify-center rounded-[11px] bg-brand px-3 font-display text-[12px] font-bold text-white no-underline hover:brightness-95 sm:flex-none sm:text-[12.5px]"
    >
      {editLabel}
    </a>
    <a
      href="/dashboard/events/eventDetails?id={event.id}"
      class="inline-flex h-[38px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[11px] border border-[#E2E8F0] bg-white px-3 text-[12px] font-semibold text-[#0F172A] no-underline hover:bg-[#FAF9F6] sm:flex-none sm:text-[12.5px]"
    >
      <Eye class="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
      View
    </a>
    <EventCardMenu {event} {canShare} />
  </div>
</article>
