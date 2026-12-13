<script>
  // @ts-nocheck
  /**
   * Organiser events list. Status cards filter the catalog.
   */
  import { fade } from "svelte/transition";
  import { onMount } from "svelte";
  import Search from "lucide-svelte/icons/search";
  import SearchX from "lucide-svelte/icons/search-x";
  import X from "lucide-svelte/icons/x";
  import Plus from "lucide-svelte/icons/plus";
  import LayoutGrid from "lucide-svelte/icons/layout-grid";
  import List from "lucide-svelte/icons/list";
  import EventsStatusStrip from "$lib/components/organizer/events/EventsStatusStrip.svelte";
  import OrganiserEventCard from "$lib/components/organizer/events/OrganiserEventCard.svelte";
  import OrganiserEventRow from "$lib/components/organizer/events/OrganiserEventRow.svelte";
  import RecentEventsEmpty from "$lib/components/organizer/events/RecentEventsEmpty.svelte";
  import {
    mapOrganiserEvent,
    isActiveStatus,
  } from "$lib/components/organizer/events/mapOrganiserEvent.js";

  const PAGE = 9;

  let events = [];
  let isLoading = true;
  let error = null;
  let searchQuery = "";
  let activeFilter = "published";
  let sortKey = "upcoming";
  let view = "grid";
  let visibleCount = PAGE;
  let pageToken = "";

  onMount(loadEvents);

  async function loadEvents() {
    try {
      isLoading = true;
      error = null;
      const response = await fetch("/loadUserEventsApi");
      const result = await response.json();
      if (result.success) {
        events = (result.events || []).map(mapOrganiserEvent);
      } else {
        error = result.error || "Failed to load events";
      }
    } catch {
      error = "Failed to load events";
    } finally {
      isLoading = false;
    }
  }

  function matchesFilter(event, filter) {
    const { status } = event;
    if (filter === "published") return isActiveStatus(status);
    if (filter === "past") return status === "completed";
    if (filter === "draft") return status === "draft";
    if (filter === "cancelled") return status === "cancelled";
    return true;
  }

  function matchesQuery(event, query) {
    if (!query) return true;
    const names = (event.ticketNames || []).join(" ");
    return `${event.title || ""} ${event.location || ""} ${names}`.toLowerCase().includes(query);
  }

  function compareEvents(a, b, key) {
    if (key === "sold") {
      return b.ticketsSold - a.ticketsSold || a.title.localeCompare(b.title);
    }
    if (key === "revenue") {
      return b.revenueValue - a.revenueValue || a.title.localeCompare(b.title);
    }
    const ad = a.dateRaw || "9999-99-99";
    const bd = b.dateRaw || "9999-99-99";
    if (ad !== bd) return ad < bd ? -1 : 1;
    const at = a.timeRaw || "99:99";
    const bt = b.timeRaw || "99:99";
    if (at !== bt) return at < bt ? -1 : 1;
    return a.title.localeCompare(b.title);
  }

  $: counts = {
    all: events.length,
    published: events.filter((e) => isActiveStatus(e.status)).length,
    past: events.filter((e) => e.status === "completed").length,
    draft: events.filter((e) => e.status === "draft").length,
    cancelled: events.filter((e) => e.status === "cancelled").length,
  };

  $: query = searchQuery.trim().toLowerCase();
  $: {
    const next = `${activeFilter}|${query}|${sortKey}`;
    if (next !== pageToken) {
      pageToken = next;
      visibleCount = PAGE;
    }
  }
  $: filteredEvents = events
    .filter((e) => matchesFilter(e, activeFilter) && matchesQuery(e, query))
    .sort((a, b) => compareEvents(a, b, sortKey));
  $: shownEvents = filteredEvents.slice(0, visibleCount);
  $: remaining = Math.max(0, filteredEvents.length - shownEvents.length);
  $: moreStep = Math.min(PAGE, remaining);

  function mobileCount(n) {
    if (activeFilter === "all") return n === 1 ? "1 event" : `${n} events`;
    if (activeFilter === "published") return n === 1 ? "1 published" : `${n} published`;
    if (activeFilter === "past") return n === 1 ? "1 past" : `${n} past`;
    if (activeFilter === "draft") return n === 1 ? "1 draft" : `${n} drafts`;
    return n === 1 ? "1 cancelled" : `${n} cancelled`;
  }

  function desktopCount(n) {
    const noun = n === 1 ? "event" : "events";
    if (activeFilter === "all") return `Showing ${n} ${noun}`;
    const word = {
      published: "published",
      past: "past",
      draft: "draft",
      cancelled: "cancelled",
    }[activeFilter];
    return `Showing ${n} ${word} ${noun}`;
  }

  function clearFilters() {
    searchQuery = "";
    activeFilter = "all";
  }

  function showMore() {
    visibleCount += PAGE;
  }
</script>

<div class="flex flex-col gap-4 sm:gap-5" in:fade={{ duration: 200 }}>
  {#if error}
    <div
      class="flex flex-col items-center gap-3 rounded-xl border border-[#EFECE6] bg-white p-8 text-center shadow-[0_12px_36px_-12px_rgba(15,23,42,0.06)]"
    >
      <p class="m-0 text-[15px] font-bold text-[#0F172A]">We couldn't load your events</p>
      <p class="m-0 text-[13px] text-[#64748B]">{error}</p>
      <button
        type="button"
        class="cursor-pointer rounded-[10px] bg-brand px-5 py-2.5 text-[14px] font-bold text-white hover:brightness-95"
        on:click={loadEvents}
      >
        Try Again
      </button>
    </div>
  {:else}
    {#if isLoading}
      <div
        class="flex gap-2.5 overflow-hidden lg:grid lg:grid-cols-5"
        aria-hidden="true"
      >
        {#each Array(5) as _}
          <div class="h-[132px] min-w-[136px] shrink-0 animate-pulse rounded-[18px] bg-[#E8E5DD]/70 lg:min-w-0"></div>
        {/each}
      </div>
    {:else}
      <EventsStatusStrip
        {counts}
        active={activeFilter}
        on:select={(e) => (activeFilter = e.detail)}
      />
    {/if}

    <div class="flex flex-col justify-between gap-2.5 sm:gap-3 lg:flex-row lg:items-center">
      <div class="flex max-w-[640px] flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        <label class="relative block w-full">
          <span class="sr-only">Search events</span>
          <Search
            class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
            aria-hidden="true"
          />
          <input
            type="text"
            bind:value={searchQuery}
            placeholder="Search title, venue, or ticket"
            class="h-[42px] w-full rounded-[12px] border border-[#E2E8F0] bg-white pl-10 pr-10 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
          {#if searchQuery}
            <button
              type="button"
              class="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center text-[#94A3B8] hover:text-[#0F172A]"
              aria-label="Clear search"
              on:click={() => (searchQuery = "")}
            >
              <X class="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          {/if}
        </label>

        <div class="flex items-center justify-between gap-2 sm:justify-start">
          <label class="sr-only" for="event-sort">Sort events</label>
          <select
            id="event-sort"
            bind:value={sortKey}
            class="h-[40px] cursor-pointer rounded-[12px] border border-[#E2E8F0] bg-white px-3 text-[12.5px] font-semibold text-[#334155] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 sm:h-[42px]"
          >
            <option value="upcoming">Sort: Upcoming</option>
            <option value="sold">Sort: Most sold</option>
            <option value="revenue">Sort: Revenue</option>
          </select>

          <div
            class="flex h-[40px] items-center rounded-[12px] border border-[#E2E8F0] bg-white p-1 sm:h-[42px]"
            role="group"
            aria-label="Catalog layout"
          >
            <button
              type="button"
              class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] {view === 'grid'
                ? 'bg-brand text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'}"
              aria-pressed={view === "grid"}
              aria-label="Grid view"
              on:click={() => (view = "grid")}
            >
              <LayoutGrid class="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] {view === 'list'
                ? 'bg-brand text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'}"
              aria-pressed={view === "list"}
              aria-label="List view"
              on:click={() => (view = "list")}
            >
              <List class="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {#if !isLoading}
            <span class="text-[11.5px] font-medium text-[#64748B] lg:hidden">
              {mobileCount(filteredEvents.length)}
            </span>
          {/if}
        </div>
      </div>

      <div class="hidden items-center justify-end gap-3 lg:flex">
        {#if !isLoading}
          <span class="text-[13px] font-medium text-[#64748B]">
            {desktopCount(filteredEvents.length)}
          </span>
        {/if}
        <a
          href="/dashboard/events/createEvent"
          class="inline-flex h-[42px] items-center gap-1.5 rounded-[12px] bg-brand px-4 font-display text-[13px] font-bold text-white no-underline shadow-[0_6px_16px_-4px_rgba(255,90,31,0.45)] hover:brightness-95"
        >
          <Plus class="h-4 w-4" aria-hidden="true" />
          Create Event
        </a>
      </div>
    </div>

    {#if isLoading}
      <div
        class="grid grid-cols-1 gap-3.5 rounded-[24px] border border-[#EFECE6] bg-white p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3"
        aria-busy="true"
        aria-label="Loading events"
      >
        {#each Array(2) as _}
          <div class="h-64 animate-pulse rounded-[20px] bg-[#E8E5DD]/70"></div>
        {/each}
      </div>
    {:else if events.length === 0}
      <RecentEventsEmpty />
    {:else}
      <div
        class="rounded-[24px] border border-[#EFECE6] bg-white p-4 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.06)] sm:p-5"
      >
        {#if shownEvents.length === 0}
          <div class="flex flex-col items-center gap-2 py-10 text-center">
            <SearchX class="h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p class="m-0 text-[15px] font-bold text-[#0F172A]">No events match</p>
            <p class="m-0 text-[13px] text-[#64748B]">Try a different name or status.</p>
            <button
              type="button"
              class="mt-1 cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-semibold text-[#0F172A] hover:border-brand/40"
              on:click={clearFilters}
            >
              Clear filters
            </button>
          </div>
        {:else if view === "list"}
          <div class="flex flex-col gap-3">
            {#each shownEvents as event (event.id)}
              <OrganiserEventRow {event} />
            {/each}
          </div>
        {:else}
          <div class="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
            {#each shownEvents as event (event.id)}
              <OrganiserEventCard {event} />
            {/each}
          </div>
        {/if}

        {#if filteredEvents.length > PAGE}
          <div
            class="mt-5 flex flex-col items-center justify-between gap-3 border-t border-[#F1F5F9] pt-4 sm:flex-row"
          >
            <p class="m-0 text-[13px] font-medium text-[#64748B]">
              Showing {shownEvents.length} of {filteredEvents.length} events
            </p>
            {#if remaining > 0}
              <button
                type="button"
                class="inline-flex h-[40px] cursor-pointer items-center rounded-[12px] border border-[#E2E8F0] bg-white px-4 text-[13px] font-semibold text-[#0F172A] hover:bg-[#FAF9F6]"
                on:click={showMore}
              >
                Show more (+{moreStep})
              </button>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</div>
