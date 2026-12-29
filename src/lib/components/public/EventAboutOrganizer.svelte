<script>
  // @ts-nocheck
  /**
   * About + organiser for marketplace event detail.
   * Verified / past events / bio render only when real values are passed.
   */
  import CircleCheck from "lucide-svelte/icons/circle-check";

  export let description = "";
  export let organizerName = "";
  export let verified = false;
  /** @type {number | null} */
  export let pastEventsCount = null;
  export let bio = "";

  $: trimmedDescription = (description || "").trim();
  $: trimmedOrganizer = (organizerName || "").trim();
  $: initials = (() => {
    const name = trimmedOrganizer;
    if (!name) return "?";
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  })();

  $: showOrganizer = !!trimmedOrganizer;
  $: showBlock = !!(trimmedDescription || showOrganizer);
</script>

{#if showBlock}
  <div class="flex w-full flex-col gap-4">
    {#if trimmedDescription}
      <div class="rounded-3xl border border-paper-border bg-paper p-4 shadow-public-card sm:p-5">
        <p class="m-0 text-sm leading-6 text-ink-secondary">{trimmedDescription}</p>
      </div>
    {/if}

    {#if showOrganizer}
      <div
        class="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-paper-border bg-paper p-4 shadow-public-card sm:p-5"
      >
        <div class="flex min-w-0 items-center gap-3">
          <div
            class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-sm font-extrabold text-white"
            aria-hidden="true"
          >
            {initials}
          </div>
          <div class="flex min-w-0 flex-col gap-1">
            <p class="m-0 truncate text-sm font-extrabold text-ink sm:text-base">{trimmedOrganizer}</p>
            {#if verified}
              <span class="inline-flex items-center gap-2 text-xs text-ink-secondary">
                <CircleCheck size={14} class="text-brand" aria-hidden="true" />
                Verified Local Organiser{#if pastEventsCount != null}
                  · {pastEventsCount} Past Events{/if}
              </span>
            {:else if pastEventsCount != null}
              <span class="text-xs text-ink-secondary">{pastEventsCount} Past Events</span>
            {/if}
            {#if bio}
              <p class="m-0 text-xs leading-5 text-ink-secondary">{bio}</p>
            {/if}
          </div>
        </div>
      </div>
    {/if}
  </div>
{/if}
