<script>
  // @ts-nocheck
  /** Searchable event checkboxes. The parent owns the selected ids. */
  import { createEventDispatcher } from "svelte";
  import Check from "lucide-svelte/icons/check";
  import Search from "lucide-svelte/icons/search";
  import { formatEventDateTime } from "$lib/components/door/doorFormat.js";

  /** @type {{ id: string, name: string, date: string | null }[]} */
  export let events = [];
  /** @type {string[]} */
  export let selected = [];
  export let error = "";
  export let idPrefix = "staff-event";
  export let busy = false;

  const dispatch = createEventDispatcher();

  let query = "";

  $: needle = query.trim().toLowerCase();
  $: filtered = needle
    ? events.filter((event) => {
        const date = formatEventDateTime(event.date).toLowerCase();
        return (
          String(event.name || "").toLowerCase().includes(needle) ||
          date.includes(needle) ||
          String(event.date || "").toLowerCase().includes(needle)
        );
      })
    : events;
  $: shownIds = filtered.map((event) => event.id);
  $: allShown = shownIds.length > 0 && shownIds.every((id) => selected.includes(id));

  function emit(next) {
    dispatch("change", next);
  }

  function toggle(id) {
    if (busy) return;
    emit(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  function selectShown() {
    if (busy) return;
    emit([...new Set([...selected, ...shownIds])]);
  }

  function clearAll() {
    if (busy) return;
    emit([]);
  }
</script>

<div class="flex w-full flex-col gap-2">
  <div class="flex items-center justify-between gap-2">
    <span class="text-sm font-semibold text-ink">Assign Events Access</span>
    <span class="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
      {selected.length} selected
    </span>
  </div>

  {#if events.length === 0}
    <div class="rounded-xl border border-paper-border bg-paper-cream p-3">
      <p class="m-0 text-sm text-ink-secondary">No upcoming published events. Publish an event to assign staff.</p>
      <a href="/dashboard/events/createEvent" class="mt-2 inline-block text-sm font-semibold text-brand hover:underline">
        Create Event
      </a>
    </div>
  {:else}
    <div
      class="flex flex-col gap-2 rounded-xl border bg-white p-2 {error ? 'border-red-500' : 'border-paper-border'}"
    >
      <div class="flex items-center justify-between gap-2 px-1">
        <label class="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-paper-cream px-2.5 py-2">
          <Search size={14} class="shrink-0 text-ink-muted" aria-hidden="true" />
          <span class="sr-only">Search events</span>
          <input
            type="search"
            bind:value={query}
            placeholder="Search events by name or date..."
            class="w-full border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-ink-muted focus:ring-0"
          />
        </label>
        <div class="flex shrink-0 items-center gap-2">
          <button
            type="button"
            class="text-xs font-bold text-brand hover:underline disabled:opacity-50"
            disabled={busy || shownIds.length === 0 || allShown}
            on:click={selectShown}
          >
            Select all
          </button>
          <button
            type="button"
            class="text-xs font-bold text-ink-secondary hover:underline disabled:opacity-50"
            disabled={busy || selected.length === 0}
            on:click={clearAll}
          >
            Clear all
          </button>
        </div>
      </div>

      <div class="max-h-[176px] overflow-y-auto pr-1">
        {#if filtered.length === 0}
          <p class="m-0 px-2 py-3 text-sm text-ink-muted">No events match.</p>
        {:else}
          <ul class="m-0 flex list-none flex-col gap-1 p-0">
            {#each filtered as event (event.id)}
              {@const checked = selected.includes(event.id)}
              <li>
                <label
                  class="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 {checked
                    ? 'bg-brand-soft'
                    : 'hover:bg-paper-cream'} {busy ? 'pointer-events-none opacity-60' : ''}"
                >
                  <input
                    id="{idPrefix}-{event.id}"
                    type="checkbox"
                    class="sr-only"
                    checked={checked}
                    disabled={busy}
                    on:change={() => toggle(event.id)}
                  />
                  <span
                    class="flex size-4 shrink-0 items-center justify-center rounded border {checked
                      ? 'border-brand bg-brand text-white'
                      : 'border-paper-border bg-white'}"
                    aria-hidden="true"
                  >
                    {#if checked}
                      <Check size={12} strokeWidth={3} />
                    {/if}
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-sm font-semibold text-ink">{event.name}</span>
                    <span class="block text-xs text-ink-secondary">{formatEventDateTime(event.date)}</span>
                  </span>
                </label>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </div>
    {#if error}
      <p class="m-0 text-sm text-red-600" role="alert">{error}</p>
    {/if}
  {/if}
</div>
