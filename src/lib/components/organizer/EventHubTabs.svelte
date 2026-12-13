<script>
  // @ts-nocheck
  /** Hub tabs. Generate stays private-only. Settings stays on every event. */
  import { hubTabsFor } from "$lib/eventHubTabs";

  /** @type {any} */
  export let event = null;
  /** @type {"overview" | "guests" | "generate" | "settings"} */
  export let active = "overview";

  $: eventId = event?.id || "";
  $: tabs = hubTabsFor(event);
  $: guestCount = Array.isArray(event?.guests) ? event.guests.length : 0;
  $: colClass = tabs.length >= 4 ? "grid-cols-4" : "grid-cols-3";

  function hrefFor(id) {
    const q = new URLSearchParams();
    q.set("id", eventId);
    if (id !== "overview") q.set("tab", id);
    return `/dashboard/events/eventDetails?${q.toString()}`;
  }
</script>

<nav aria-label="Event hub">
  <div class="hidden items-center gap-6 border-b border-paper-border lg:flex">
    {#each tabs as tab}
      {@const on = active === tab.id}
      <a
        href={hrefFor(tab.id)}
        class="inline-flex items-center gap-1.5 border-b-2 pb-2.5 text-[13.5px] no-underline {on
          ? 'border-brand font-display font-bold text-brand'
          : 'border-transparent font-semibold text-ink-secondary hover:text-ink'}"
        aria-current={on ? "page" : undefined}
      >
        {tab.label}
        {#if tab.id === "guests"}
          <span class="rounded-md bg-paper-cream px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-ink-body">
            {guestCount}
          </span>
        {/if}
      </a>
    {/each}
  </div>

  <div class="grid p-1 lg:hidden {colClass} rounded-[14px] bg-paper-cream">
    {#each tabs as tab}
      {@const on = active === tab.id}
      <a
        href={hrefFor(tab.id)}
        class="inline-flex min-w-0 items-center justify-center gap-1 rounded-[10px] px-1 py-1.5 text-center text-[12px] no-underline {on
          ? 'bg-paper font-display font-bold text-ink shadow-sm'
          : 'font-semibold text-ink-secondary'}"
        aria-current={on ? "page" : undefined}
      >
        <span class="truncate">{tab.label}</span>
        {#if tab.id === "guests"}
          <span class="shrink-0 rounded-md bg-paper-cream px-1 py-0.5 text-[10px] font-bold tabular-nums text-ink-body">
            {guestCount}
          </span>
        {/if}
      </a>
    {/each}
  </div>
</nav>
