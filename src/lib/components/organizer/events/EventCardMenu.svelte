<script>
  // @ts-nocheck
  /**
   * Overflow menu on an organiser event: share a public event, open the door scanner.
   */
  import Ellipsis from "lucide-svelte/icons/ellipsis";
  import QrCode from "lucide-svelte/icons/qr-code";
  import Share2 from "lucide-svelte/icons/share-2";
  import ShareEventModal from "$lib/components/ShareEventModal.svelte";

  /** @type {{ id: string | number, title?: string, date?: string, location?: string | null }} */
  export let event;
  export let canShare = false;
  /** Tailwind classes for trigger size, radius, and background. */
  export let triggerClass =
    "h-[38px] w-[38px] shrink-0 rounded-[11px] border-[#E2E8F0] bg-white hover:bg-[#FAF9F6]";

  let open = false;
  let shareOpen = false;
  let root;
  let trigger;

  $: eventId = event?.id;
  $: eventTitle = event?.title || "event";

  function toggle() {
    open = !open;
  }

  function close(focusTrigger = false) {
    open = false;
    if (focusTrigger) trigger?.focus();
  }

  function onShare() {
    close();
    shareOpen = true;
  }

  /** @param {MouseEvent} e */
  function onWindowClick(e) {
    if (open && root && !root.contains(e.target)) close();
  }

  /** @param {KeyboardEvent} e */
  function onWindowKeydown(e) {
    if (open && e.key === "Escape") close(true);
  }
</script>

<svelte:window on:click={onWindowClick} on:keydown={onWindowKeydown} />

<div class="relative {open ? 'z-40' : 'z-0'}" bind:this={root}>
  <button
    bind:this={trigger}
    type="button"
    class="flex cursor-pointer items-center justify-center border text-[#64748B] transition-colors hover:text-[#0F172A] {triggerClass}"
    aria-haspopup="menu"
    aria-expanded={open}
    aria-label="More actions for {eventTitle}"
    on:click|stopPropagation={toggle}
  >
    <Ellipsis class="h-4 w-4" aria-hidden="true" />
  </button>

  {#if open}
    <div
      class="absolute bottom-full right-0 z-40 mb-1 min-w-[196px] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white py-1 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)]"
      role="menu"
    >
      {#if canShare}
        <button
          type="button"
          role="menuitem"
          class="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-[13px] font-semibold text-[#0F172A] hover:bg-[#FAF9F6]"
          on:click={onShare}
        >
          <Share2 class="h-4 w-4 text-[#64748B]" aria-hidden="true" />
          Share event
        </button>
      {/if}
      <a
        href="/dashboard/scanner/{eventId}"
        role="menuitem"
        class="flex w-full items-center gap-2 px-3 py-2 text-[13px] font-semibold text-[#0F172A] no-underline hover:bg-[#FAF9F6]"
        on:click={() => close()}
      >
        <QrCode class="h-4 w-4 text-[#64748B]" aria-hidden="true" />
        Open door scanner
      </a>
    </div>
  {/if}
</div>

<ShareEventModal {event} isOpen={shareOpen} on:close={() => (shareOpen = false)} />
