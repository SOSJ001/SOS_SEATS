<script>
  // @ts-nocheck
  import { createEventDispatcher } from "svelte";
  import Search from "lucide-svelte/icons/search";
  import X from "lucide-svelte/icons/x";
  import ChevronDown from "lucide-svelte/icons/chevron-down";
  import Filter from "lucide-svelte/icons/filter";
  import Shield from "lucide-svelte/icons/shield";
  import StaffMemberCard from "./StaffMemberCard.svelte";

  /** @type {{ id: string, type: string, contact: string, label: string | null, createdAt: string, events: { id: string, name: string, date: string | null }[] }[]} */
  export let staff = [];
  /** @type {{ id: string, name: string, date: string | null }[]} */
  export let eligibleEvents = [];

  const dispatch = createEventDispatcher();

  let query = "";
  let eventId = "";
  let eventQuery = "";
  let eventOpen = false;
  let visible = 8;
  let filterKey = "";
  let root;

  $: needle = query.trim().toLowerCase();
  $: eventOptions = uniqueEvents(staff, eligibleEvents);
  $: chosen = eventOptions.find((event) => event.id === eventId) || null;
  $: eventNeedle = eventQuery.trim().toLowerCase();
  $: eventChoices = eventNeedle
    ? eventOptions.filter((event) => String(event.name || "").toLowerCase().includes(eventNeedle))
    : eventOptions;
  $: filtered = staff.filter((member) => {
    if (eventId && !member.events.some((event) => event.id === eventId)) return false;
    if (!needle) return true;
    const hay = [
      member.contact,
      member.label,
      ...member.events.map((event) => event.name),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(needle);
  });
  $: {
    const nextKey = `${needle}|${eventId}`;
    if (nextKey !== filterKey) {
      filterKey = nextKey;
      visible = 8;
    }
  }
  $: shown = filtered.slice(0, visible);
  $: remaining = Math.max(filtered.length - shown.length, 0);
  $: more = Math.min(10, remaining);

  function uniqueEvents(members, eligible) {
    const map = new Map();
    for (const event of eligible) map.set(event.id, event);
    for (const member of members) {
      for (const event of member.events) {
        if (!map.has(event.id)) map.set(event.id, event);
      }
    }
    return [...map.values()];
  }

  function chooseEvent(id) {
    eventId = id;
    eventOpen = false;
    eventQuery = "";
  }

  function onWindowClick(event) {
    if (!eventOpen || !root || root.contains(event.target)) return;
    eventOpen = false;
  }
</script>

<svelte:window on:click={onWindowClick} />

<section class="flex w-full flex-col gap-4 rounded-2xl border border-paper-border bg-white p-4 shadow-[0_4px_6px_rgba(0,0,0,0.04)]">
  <div class="flex items-center gap-2">
    <h2 class="m-0 text-xl font-extrabold text-ink">Existing Door Staff</h2>
    <span class="flex size-6 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">
      {filtered.length}
    </span>
  </div>

  <div class="flex gap-2">
    <label class="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-paper-border bg-white px-3 py-2.5 focus-within:border-brand">
      <Search size={16} class="shrink-0 text-ink-muted" aria-hidden="true" />
      <span class="sr-only">Search staff</span>
      <input
        type="search"
        bind:value={query}
        placeholder="Search staff by phone, email, or gate..."
        class="w-full border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
      />
      {#if query}
        <button
          type="button"
          class="flex size-6 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-paper-cream"
          aria-label="Clear search"
          on:click={() => (query = "")}
        >
          <X size={14} />
        </button>
      {/if}
    </label>

    <div class="relative w-36 shrink-0 sm:w-40" bind:this={root}>
      <button
        type="button"
        class="flex h-full w-full items-center gap-2 rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm font-semibold text-ink"
        aria-expanded={eventOpen}
        aria-haspopup="listbox"
        on:click|stopPropagation={() => (eventOpen = !eventOpen)}
      >
        <Filter size={16} class="shrink-0 text-ink-muted" aria-hidden="true" />
        <span class="min-w-0 flex-1 truncate text-left">{chosen ? chosen.name : "All Events"}</span>
        <ChevronDown size={16} class="shrink-0 text-ink-muted" aria-hidden="true" />
      </button>
      {#if eventOpen}
        <div
          class="absolute right-0 z-30 mt-1 flex w-64 max-h-72 flex-col overflow-hidden rounded-xl border border-paper-border bg-white shadow-[0_12px_24px_rgba(18,4,28,0.12)]"
        >
          <label class="flex items-center gap-2 border-b border-paper-border px-3 py-2">
            <Search size={14} class="shrink-0 text-ink-muted" aria-hidden="true" />
            <span class="sr-only">Search events</span>
            <input
              type="search"
              bind:value={eventQuery}
              placeholder="Search events..."
              class="w-full border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
            />
          </label>
          <ul class="m-0 max-h-56 list-none overflow-y-auto p-1" role="listbox">
            <li>
              <button
                type="button"
                class="w-full rounded-lg px-2 py-2 text-left text-sm {eventId ? 'text-ink' : 'bg-brand-soft font-semibold text-brand'}"
                on:click={() => chooseEvent("")}
              >
                All events
              </button>
            </li>
            {#each eventChoices as event (event.id)}
              <li>
                <button
                  type="button"
                  class="w-full truncate rounded-lg px-2 py-2 text-left text-sm {event.id === eventId
                    ? 'bg-brand-soft font-semibold text-brand'
                    : 'text-ink hover:bg-paper-cream'}"
                  on:click={() => chooseEvent(event.id)}
                >
                  {event.name}
                </button>
              </li>
            {/each}
            {#if eventChoices.length === 0}
              <li class="px-2 py-3 text-sm text-ink-muted">No events match.</li>
            {/if}
          </ul>
        </div>
      {/if}
    </div>
  </div>

  {#if staff.length === 0}
    <p class="m-0 text-sm text-ink-secondary">No door staff yet.</p>
  {:else if filtered.length === 0}
    <p class="m-0 text-sm text-ink-secondary">No staff match.</p>
  {:else}
    <div class="flex flex-col gap-3 lg:max-h-[500px] lg:overflow-y-auto lg:pr-1">
      {#each shown as member (member.id)}
        <StaffMemberCard
          staff={member}
          on:edit={(event) => dispatch("edit", event.detail)}
          on:revoked={(event) => dispatch("revoked", event.detail)}
        />
      {/each}
    </div>
    {#if remaining > 0}
      <div class="flex items-center justify-between gap-3">
        <p class="m-0 text-xs text-ink-muted">Showing {shown.length} of {filtered.length} staff</p>
        <button
          type="button"
          class="text-xs font-bold text-brand hover:underline"
          on:click={() => (visible += more)}
        >
          Show more (+{more})
        </button>
      </div>
    {/if}
  {/if}

  <div class="flex items-center justify-between gap-3 border-t border-paper-border pt-3">
    <p class="m-0 flex min-w-0 items-start gap-2 text-xs leading-snug text-ink-muted">
      <Shield size={16} class="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
      <span>Scanners can only check in tickets for assigned events.</span>
    </p>
    <p class="m-0 shrink-0 text-xs text-ink-muted">Role: Scanner</p>
  </div>
</section>
