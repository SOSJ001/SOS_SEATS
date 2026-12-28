<script>
  // @ts-nocheck
  /** Paid confirmation. The pass is the shared ticket. The receipt is the Monime payment. */
  import { downloadImage, showToast } from "$lib/store";
  import { ticketPreviewLayout } from "$lib/client/ticketLayout";
  import { exportTicketCardPng } from "$lib/client/exportTicketCard";
  import TicketLivePreview from "$lib/components/organizer/TicketLivePreview.svelte";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import Check from "lucide-svelte/icons/check";
  import Download from "lucide-svelte/icons/download";
  import Lock from "lucide-svelte/icons/lock";
  import Share2 from "lucide-svelte/icons/share-2";

  export let eventName = "";
  export let eventDate = "";
  export let eventTime = "";
  export let eventLocation = "";
  /** @type {Array<{ name?: string }>} */
  export let ticketTypes = [];
  /** @type {Record<string, any> | null} */
  export let ticketDesignConfig = null;
  export let ticketCount = 1;
  export let amountLabel = "";
  export let amountTitle = "Amount Paid";
  export let paymentMethod = "Orange Money";
  export let timestamp = "";
  export let orderNumber = "";
  export let qrData = "";
  /** @type {Array<{ ticketNumber?: string, qrPayload?: string, ticketTypeName?: string }>} */
  export let tickets = [];
  export let guest = false;
  export let shareUrl = "/marketplace";
  export let primaryHref = "/dashboard/my-tickets";
  export let browseHref = "/marketplace";

  let downloading = false;

  $: ticketWord = ticketCount === 1 ? "ticket" : "tickets";
  $: previewLayout = ticketPreviewLayout(ticketDesignConfig);
  $: orderIdDisplay = orderNumber?.startsWith("#") ? orderNumber : `#${orderNumber}`;
  $: downloadTickets =
    tickets?.filter((ticket) => ticket?.qrPayload)?.length > 0
      ? tickets.filter((ticket) => ticket?.qrPayload)
      : qrData
        ? [
            {
              ticketNumber: orderNumber,
              qrPayload: qrData,
              ticketTypeName: ticketTypes?.[0]?.name || "Ticket",
            },
          ]
        : [];
  $: previewTickets =
    downloadTickets.length > 0
      ? downloadTickets
      : [{ ticketNumber: "", qrPayload: qrData, ticketTypeName: "" }];
  $: downloadLabel =
    downloadTickets.length > 1 ? "Download tickets" : "Download ticket";

  function ticketFilename(ticketNumber) {
    const raw = String(ticketNumber || orderNumber || "ticket")
      .replace(/^#/, "")
      .replace(/[^\w.-]+/g, "-");
    return `ticket-${raw || "ticket"}.png`;
  }

  async function downloadTicketFiles() {
    if (downloading) return;
    if (downloadTickets.length === 0) {
      showToast(
        "error",
        "Download unavailable",
        "This ticket is not ready to download yet."
      );
      return;
    }

    downloading = true;
    try {
      if (typeof document !== "undefined" && document.fonts?.ready) {
        await document.fonts.ready;
      }
      for (let i = 0; i < downloadTickets.length; i++) {
        const ticket = downloadTickets[i];
        const dataUrl = await exportTicketCardPng({
          layout: previewLayout,
          eventName,
          eventDate,
          eventTime,
          eventLocation,
          ticketTypes: [{ name: ticket.ticketTypeName || ticketTypes?.[0]?.name || "Ticket" }],
          ticketNumber: ticket.ticketNumber || orderNumber,
          qrData: ticket.qrPayload,
          scale: 1.5,
        });
        downloadImage(dataUrl, ticketFilename(ticket.ticketNumber));
        if (i < downloadTickets.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
      showToast(
        "success",
        downloadTickets.length > 1 ? "Tickets downloaded" : "Ticket downloaded",
        "Save the image and show the QR code at the door."
      );
    } catch {
      showToast("error", "Download failed", "Could not download this ticket.");
    } finally {
      downloading = false;
    }
  }

  async function shareWithFriends() {
    const url =
      typeof window !== "undefined" && shareUrl.startsWith("/")
        ? `${window.location.origin}${shareUrl}`
        : shareUrl;
    const title = eventName || "SOS SEATS";
    const text = `I just got tickets for ${eventName} on SOS SEATS!`;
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
    class="m-0 mt-3 text-center font-display text-[24px] font-extrabold tracking-[-0.02em] text-[#0F172A]"
  >
    Payment Confirmed!
  </h2>
  <p class="m-0 mt-1 max-w-[310px] text-center text-[12.5px] leading-[1.45] text-[#64748B]">
    Your tickets have been reserved and secured. Check in with your QR code at the door.
  </p>

  <div class="mt-2.5 inline-flex flex-wrap items-center justify-center gap-2 text-[12px]">
    <span
      class="rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700"
    >
      Valid
    </span>
    <p class="m-0 text-center font-medium text-[#475569]">
      {ticketCount} {ticketWord} secured for
      <span class="font-semibold text-[#0F172A]">{eventName}</span>
    </p>
  </div>

  <div class="mt-4 flex w-full max-w-full flex-col gap-3">
    {#each previewTickets as ticket, i (ticket.qrPayload || i)}
      <TicketLivePreview
        layout={previewLayout}
        {eventName}
        {eventDate}
        {eventTime}
        {eventLocation}
        ticketTypes={ticket.ticketTypeName ? [{ name: ticket.ticketTypeName }] : ticketTypes}
        ticketNumber={ticket.ticketNumber || orderNumber}
        qrData={ticket.qrPayload}
      />
    {/each}
  </div>

  {#if guest}
    <button
      type="button"
      class="mt-3.5 flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[13px] bg-brand font-display text-[14px] font-bold text-white shadow-[0_6px_18px_-4px_rgba(255,85,0,0.45)] transition-all hover:brightness-95 active:scale-[0.995] disabled:cursor-wait disabled:opacity-70"
      on:click={downloadTicketFiles}
      disabled={downloading}
    >
      <Download size={16} aria-hidden="true" />
      {downloading ? "Preparing download..." : downloadLabel}
    </button>
  {:else}
    <a
      href={primaryHref}
      class="mt-3.5 flex h-[46px] w-full items-center justify-center gap-2 rounded-[13px] bg-brand font-display text-[14px] font-bold text-white no-underline shadow-[0_6px_18px_-4px_rgba(255,85,0,0.45)] transition-all hover:brightness-95 active:scale-[0.995]"
    >
      Show in My Tickets
      <ArrowRight size={16} aria-hidden="true" />
    </a>
    <button
      type="button"
      class="mt-2.5 flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white text-[13px] font-semibold text-[#0F172A] transition-all hover:border-[#CBD5E1] hover:bg-[#FAF9F6] disabled:cursor-wait disabled:opacity-70"
      on:click={downloadTicketFiles}
      disabled={downloading}
    >
      <Download size={15} aria-hidden="true" />
      {downloading ? "Preparing download..." : downloadLabel}
    </button>
  {/if}
  <button
    type="button"
    class="mt-2.5 flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white text-[13px] font-semibold text-[#0F172A] transition-all hover:border-[#CBD5E1] hover:bg-[#FAF9F6]"
    on:click={shareWithFriends}
  >
    <Share2 size={15} aria-hidden="true" />
    Share with Friends
  </button>
  {#if guest}
    <p class="m-0 mt-2.5 text-center text-[12px] text-[#64748B]">
      Lost your ticket?
      <a href="/find-your-tickets" class="font-semibold text-brand no-underline hover:underline">
        Find your tickets
      </a>
    </p>
  {/if}

  <div class="mt-3.5 w-full space-y-2 rounded-[15px] border border-brand/30 bg-brand-soft px-4 py-3 text-left text-[12px]">
    <div class="flex items-center justify-between gap-3">
      <span class="text-[#64748B]">Event</span>
      <span class="min-w-0 truncate text-right font-semibold text-[#0F172A]">{eventName}</span>
    </div>
    <div class="flex items-center justify-between gap-3">
      <span class="text-[#64748B]">{amountTitle}</span>
      <span class="font-display text-[13px] font-extrabold tabular-nums text-brand">{amountLabel}</span>
    </div>
    <div class="flex items-center justify-between gap-3">
      <span class="text-[#64748B]">Payment Method</span>
      <span class="font-semibold text-[#0F172A]">{paymentMethod}</span>
    </div>
    <div class="flex items-center justify-between gap-3">
      <span class="text-[#64748B]">Timestamp</span>
      <span class="font-medium tabular-nums text-[#334155]">{timestamp}</span>
    </div>
    <div class="flex items-center justify-between gap-3 border-t border-dashed border-brand/30 pt-2">
      <span class="text-[#64748B]">Order Number</span>
      <span class="min-w-0 truncate font-mono font-bold text-[#0F172A]">{orderIdDisplay}</span>
    </div>
  </div>

  <a
    href={browseHref}
    class="mt-3.5 inline-block text-[12px] font-semibold text-brand no-underline hover:underline"
  >
    Back to Browse
  </a>

  <div
    class="mt-3.5 flex w-full items-center justify-center gap-1.5 border-t border-[#F1F5F9] pt-3 text-[11px] text-[#94A3B8]"
  >
    <Lock size={12} class="shrink-0" aria-hidden="true" />
    <p class="m-0">Payment processed by Monime</p>
  </div>
</div>
