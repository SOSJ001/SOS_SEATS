<script>
  // @ts-nocheck
  /** Issued free ticket. The pass is the shared ticket. Share and My Tickets stay here. */
  import { showToast } from "$lib/store";
  import { ticketPreviewLayout } from "$lib/client/ticketLayout";
  import TicketLivePreview from "$lib/components/organizer/TicketLivePreview.svelte";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import Check from "lucide-svelte/icons/check";
  import Lock from "lucide-svelte/icons/lock";
  import Share2 from "lucide-svelte/icons/share-2";

  export let eventName = "";
  export let eventDate = "";
  export let eventTime = "";
  export let eventLocation = "";
  /** @type {Array<{ name?: string }>} */
  export let ticketTypes = [{ name: "Free" }];
  /** @type {Record<string, any> | null} */
  export let ticketDesignConfig = null;
  export let ticketCount = 1;
  export let orderNumber = "";
  export let qrData = "";
  export let shareUrl = "/marketplace";
  export let primaryHref = "/dashboard/my-tickets";
  export let browseHref = "/marketplace";
  export let checkedIn = false;

  $: ticketWord = ticketCount === 1 ? "ticket" : "tickets";
  $: subcopy =
    ticketCount === 1
      ? "Your free ticket has been claimed. Check in with your QR code at the door."
      : "Your free tickets have been claimed. Check in with your QR code at the door.";
  $: previewLayout = ticketPreviewLayout(ticketDesignConfig);

  async function shareWithFriends() {
    const url =
      typeof window !== "undefined" && shareUrl.startsWith("/")
        ? `${window.location.origin}${shareUrl}`
        : shareUrl;
    const title = eventName || "SOS SEATS";
    const text = `I just claimed free tickets for ${eventName} on SOS SEATS!`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title, text, url });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast("success", "Link copied", "Event link copied to clipboard.");
        return;
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
    }
    showToast("error", "Share failed", "Could not share this event.");
  }
</script>

<div class="flex w-full min-w-0 flex-col items-center">
  <div
    class="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50"
    aria-hidden="true"
  >
    <div
      class="flex h-10 w-10 items-center justify-center rounded-full border-[1.75px] border-emerald-500 bg-white text-emerald-600 shadow-sm"
    >
      <Check size={20} />
    </div>
  </div>

  <h2
    class="m-0 mt-3.5 text-center font-display text-[24px] font-extrabold tracking-[-0.02em] text-[#0F172A]"
  >
    Ticket Claimed!
  </h2>
  <p class="m-0 mt-1 max-w-[310px] text-center text-[12.5px] leading-[1.45] text-[#64748B]">
    {subcopy}
  </p>

  <div class="mt-3 inline-flex flex-wrap items-center justify-center gap-2 text-[12px]">
    <span
      class="rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700"
    >
      {checkedIn ? "Checked In" : "Valid"}
    </span>
    <p class="m-0 font-medium text-[#475569]">
      {ticketCount} free {ticketWord} claimed for
      <span class="font-semibold text-[#0F172A]">{eventName}</span>
    </p>
  </div>

  <div class="mt-4 w-full max-w-full">
    <TicketLivePreview
      layout={previewLayout}
      {eventName}
      {eventDate}
      {eventTime}
      {eventLocation}
      {ticketTypes}
      ticketNumber={orderNumber}
      {qrData}
    />
  </div>

  <a
    href={primaryHref}
    class="mt-4 flex h-[46px] w-full items-center justify-center gap-2 rounded-[13px] bg-brand font-display text-[14px] font-bold text-white no-underline shadow-[0_6px_18px_-4px_rgba(255,85,0,0.45)] transition-all hover:brightness-95 active:scale-[0.995]"
  >
    Show in My Tickets
    <ArrowRight size={16} aria-hidden="true" />
  </a>
  <button
    type="button"
    class="mt-2.5 flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white text-[13px] font-semibold text-[#0F172A] transition-all hover:border-[#CBD5E1] hover:bg-[#FAF9F6]"
    on:click={shareWithFriends}
  >
    <Share2 size={15} aria-hidden="true" />
    Share with Friends
  </button>
  <a
    href={browseHref}
    class="mt-3.5 inline-block text-[12px] font-semibold text-brand no-underline hover:underline"
  >
    Back to Browse
  </a>

  <div
    class="mt-4 flex w-full items-center justify-center gap-1.5 border-t border-[#F1F5F9] pt-3.5 text-[11px] text-[#94A3B8]"
  >
    <Lock size={12} class="shrink-0" aria-hidden="true" />
    <p class="m-0">
      Free ticket • Powered by <span class="font-semibold text-[#64748B]">SOS SEATS</span>
    </p>
  </div>
</div>
