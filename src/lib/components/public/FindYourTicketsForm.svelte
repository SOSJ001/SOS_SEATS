<script>
  // @ts-nocheck
  /** Guest lookup: payer phone + wallet receipt, then ticket preview and download. */
  import { onDestroy, onMount, tick } from "svelte";
  import { fade, slide } from "svelte/transition";
  import { downloadImage, showToast } from "$lib/store";
  import { ticketPreviewLayout } from "$lib/client/ticketLayout";
  import { exportTicketCardPng } from "$lib/client/exportTicketCard";
  import TicketLivePreview from "$lib/components/organizer/TicketLivePreview.svelte";
  import SlPhoneBoxes from "$lib/components/public/SlPhoneBoxes.svelte";
  import TransactionIdSegments from "$lib/components/public/TransactionIdSegments.svelte";
  import MonimeOrderSegments from "$lib/components/public/MonimeOrderSegments.svelte";
  import FindTicketsLimitNotice from "$lib/components/public/FindTicketsLimitNotice.svelte";
  import Download from "lucide-svelte/icons/download";
  import Search from "lucide-svelte/icons/search";
  import { slPaymentMethodForPhonePrefix } from "$lib/slPhone";

  let phone = "";
  let providerMethod = null;
  let transactionId = "";
  let receiptFieldKey = 0;
  let monimeOrder = "";
  /** @type {"provider" | "monime"} */
  export let receiptOption = "provider";
  let loading = false;
  let downloading = false;
  let errorMessage = "";
  let rateLimited = false;
  let retryAfterSeconds = null;
  let cooldownLeft = 0;
  let cooldownTimer;
  let result = null;
  let formOpen = true;
  let resultSection;
  let collapsedBar;
  let reduceMotion = false;

  onMount(() => {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  $: previewLayout = ticketPreviewLayout(result?.event?.ticketDesignConfig);
  $: tickets = result?.tickets || [];
  $: downloadable = tickets.filter((ticket) => ticket?.qrToken);
  $: providerMethod = slPaymentMethodForPhonePrefix(phone);
  $: providerReceiptLabel =
    providerMethod === "afrimoney"
      ? "AfriMoney TID"
      : providerMethod === "orange_money"
        ? "OrangeMoney Transaction ID"
        : "OrangeMoney Transaction ID or AfriMoney TID";
  $: receiptPrompt =
    receiptOption === "provider"
      ? `Enter the mobile money phone number and the ${providerReceiptLabel}.`
      : "Enter the mobile money phone number and the Order # from the Monime receipt SMS.";

  function scrollBehavior() {
    if (typeof window === "undefined") return "auto";
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
  }

  async function revealResult(payload) {
    result = payload;
    formOpen = false;
    await tick();
    await new Promise((resolve) => setTimeout(resolve, 320));
    (collapsedBar || resultSection)?.scrollIntoView({
      behavior: scrollBehavior(),
      block: "start",
    });
  }

  async function searchAgain() {
    phone = "";
    transactionId = "";
    receiptFieldKey += 1;
    monimeOrder = "";
    receiptOption = "provider";
    formOpen = true;
    result = null;
    errorMessage = "";
    clearRateLimit();
    await tick();
    document.getElementById("find-tickets-phone")?.scrollIntoView({
      behavior: scrollBehavior(),
      block: "center",
    });
  }

  function clearCooldownTimer() {
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = undefined;
    }
  }

  function clearRateLimit() {
    clearCooldownTimer();
    rateLimited = false;
    retryAfterSeconds = null;
    cooldownLeft = 0;
  }

  function startRateLimit(seconds) {
    clearCooldownTimer();
    rateLimited = true;
    errorMessage = "";
    const wait =
      typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0
        ? Math.ceil(seconds)
        : null;
    retryAfterSeconds = wait;
    cooldownLeft = wait || 0;
    if (!wait) return;
    cooldownTimer = setInterval(() => {
      cooldownLeft = Math.max(0, cooldownLeft - 1);
      if (cooldownLeft === 0) clearCooldownTimer();
    }, 1000);
  }

  function readRetryAfter(response, payload) {
    const fromPayload = Number(payload?.retryAfterSeconds);
    if (Number.isFinite(fromPayload) && fromPayload > 0) return fromPayload;
    const fromHeader = Number(response.headers.get("Retry-After"));
    if (Number.isFinite(fromHeader) && fromHeader > 0) return fromHeader;
    return null;
  }

  function friendlyError(status, payload) {
    if (status === 404) {
      return "We could not find tickets for that phone number and receipt. Check both and try again.";
    }
    if (status === 400) {
      return receiptPrompt;
    }
    return "Something went wrong. Please try again in a moment.";
  }

  async function findTickets() {
    if (rateLimited && cooldownLeft > 0) return;
    errorMessage = "";
    clearRateLimit();
    result = null;
    formOpen = true;
    const phoneValue = phone.trim();
    const receiptValue =
      receiptOption === "provider" ? transactionId.trim() : monimeOrder.trim();
    if (!phoneValue || !receiptValue) {
      errorMessage = receiptPrompt;
      return;
    }

    loading = true;
    try {
      const response = await fetch("/api/tickets/retrieve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneValue, receipt: receiptValue }),
      });
      const payload = await response.json().catch(() => ({ success: false }));
      if (response.status === 429) {
        startRateLimit(readRetryAfter(response, payload));
        return;
      }
      if (!response.ok || !payload?.success) {
        errorMessage = friendlyError(response.status, payload);
        return;
      }
      await revealResult(payload);
    } catch {
      errorMessage = "Could not reach the ticket lookup. Check your connection and try again.";
    } finally {
      loading = false;
    }
  }

  export function fillReceipt(sample) {
    if (!sample || typeof sample !== "object") return;
    const next = String(sample.id || "");
    if (sample.field === "monime") {
      monimeOrder = next.toUpperCase();
      chooseReceiptOption("monime");
      return;
    }
    if (sample.field === "orange_money" || sample.field === "afrimoney") {
      receiptOption = "provider";
      transactionId = next;
      errorMessage = "";
    }
  }

  function chooseReceiptOption(next) {
    if (receiptOption === next) return;
    receiptOption = next;
    errorMessage = "";
  }

  onDestroy(clearCooldownTimer);

  function ticketFilename(ticketNumber) {
    const raw = String(ticketNumber || result?.orderNumber || "ticket")
      .replace(/^#/, "")
      .replace(/[^\w.-]+/g, "-");
    return `ticket-${raw || "ticket"}.png`;
  }

  async function downloadTickets(list) {
    if (downloading) return;
    const items = (list || []).filter((ticket) => ticket?.qrToken);
    if (!items.length) {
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
      const event = result?.event || {};
      for (let i = 0; i < items.length; i++) {
        const ticket = items[i];
        const dataUrl = await exportTicketCardPng({
          layout: previewLayout,
          eventName: event.name || "Event",
          eventDate: event.date || "",
          eventTime: event.time || "",
          eventLocation: event.location || "",
          ticketTypes: [{ name: ticket.ticketType || "Ticket" }],
          ticketNumber: ticket.ticketNumber || result?.orderNumber || "",
          qrData: ticket.qrToken,
          scale: 1.5,
        });
        downloadImage(dataUrl, ticketFilename(ticket.ticketNumber));
        if (i < items.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
      showToast(
        "success",
        items.length > 1 ? "Tickets downloaded" : "Ticket downloaded",
        "Save the image and show the QR code at the door."
      );
    } catch {
      showToast("error", "Download failed", "Could not download this ticket.");
    } finally {
      downloading = false;
    }
  }
</script>

<div class="flex w-full min-w-0 flex-col gap-5">
  {#if formOpen}
    <form
      class="min-w-0 rounded-2xl border border-paper-border bg-paper p-4 shadow-public-card sm:p-5"
      on:submit|preventDefault={findTickets}
      transition:slide={{ duration: 280 }}
    >
      <div class="flex flex-col gap-4">
        <div class="flex flex-col gap-2">
          <label class="m-0 text-[13px] font-semibold text-ink" for="find-tickets-phone">
            Mobile money phone number
          </label>
          <SlPhoneBoxes bind:value={phone} />
        </div>

        <div class="flex flex-col gap-2">
          <div class="flex min-w-0 items-center justify-between gap-3">
            <p class="m-0 text-[13px] font-semibold text-ink">Receipt from your SMS</p>
            <span class="shrink-0 font-mono text-[11px] text-ink-muted">
              {receiptOption === "provider" ? "Dot format • A.B.C" : "Dash format • A-B-C"}
            </span>
          </div>
          <div
            class="relative grid grid-cols-2 rounded-[14px] border border-[#E6E2D8] bg-[#F4F2EC] p-1"
            role="group"
            aria-label="Receipt from your SMS"
          >
            <span
              class="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-[10px] border border-[#EFECE6] bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none {receiptOption === 'monime'
                ? 'translate-x-full'
                : 'translate-x-0'}"
              aria-hidden="true"
            ></span>
            <button
              type="button"
              class="relative z-10 flex h-[38px] items-center justify-center gap-2 px-2 font-display text-[12px] font-bold {receiptOption === 'provider'
                ? 'text-[#0F172A]'
                : 'text-[#64748B] hover:text-[#0F172A]'}"
              aria-pressed={receiptOption === "provider"}
              on:click={() => chooseReceiptOption("provider")}
            >
              <span
                class="h-2 w-2 shrink-0 rounded-full {receiptOption === 'provider' ? 'bg-brand' : 'bg-[#CBD5E1]'}"
                aria-hidden="true"
              ></span>
              <span class="truncate">OrangeMoney/AfriMoney</span>
            </button>
            <button
              type="button"
              class="relative z-10 flex h-[38px] items-center justify-center gap-2 px-2 font-display text-[12px] font-bold {receiptOption === 'monime'
                ? 'text-[#0F172A]'
                : 'text-[#64748B] hover:text-[#0F172A]'}"
              aria-pressed={receiptOption === "monime"}
              on:click={() => chooseReceiptOption("monime")}
            >
              <span
                class="h-2 w-2 shrink-0 rounded-full {receiptOption === 'monime' ? 'bg-brand' : 'bg-[#CBD5E1]'}"
                aria-hidden="true"
              ></span>
              <span class="truncate">Monime SMS</span>
            </button>
          </div>
        </div>

        {#key receiptOption}
          <div
            class="flex flex-col gap-2"
            in:fade={{ duration: reduceMotion ? 0 : 180 }}
          >
            {#if receiptOption === "provider"}
              <label class="m-0 text-[13px] font-semibold text-ink" for="find-tickets-receipt">
                {providerReceiptLabel}
              </label>
              <p class="m-0 text-[12px] text-ink-muted">
                The first part is already filled in and cannot be edited. Enter the rest of the Transaction ID.
              </p>
              {#key receiptFieldKey}
                <TransactionIdSegments bind:value={transactionId} label={providerReceiptLabel} />
              {/key}
            {:else}
              <label class="m-0 text-[13px] font-semibold text-ink" for="find-tickets-monime-order">
                Monime Order #
              </label>
              <p class="m-0 text-[12px] text-ink-muted">
                Use the Order # from the Monime receipt SMS, not the Ref. #.
              </p>
              <MonimeOrderSegments bind:value={monimeOrder} />
            {/if}
          </div>
        {/key}

        {#if rateLimited}
          <FindTicketsLimitNotice {retryAfterSeconds} />
        {:else if errorMessage}
          <p class="m-0 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-[13px] text-red-700" role="alert">
            {errorMessage}
          </p>
        {/if}

        <button
          type="submit"
          class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-brand px-6 text-[15px] font-bold text-white shadow-public-cta hover:opacity-95 disabled:cursor-wait disabled:opacity-70"
          disabled={loading || (rateLimited && cooldownLeft > 0)}
        >
          <Search size={16} aria-hidden="true" />
          {loading ? "Searching..." : rateLimited && cooldownLeft > 0 ? "Please wait" : "Find your tickets"}
        </button>
      </div>
    </form>
  {:else}
    <div
      bind:this={collapsedBar}
      class="scroll-mt-24 flex min-w-0 items-center justify-between gap-3 rounded-[14px] border border-[#E6E2D8] bg-[#F4F2EC] p-1 pl-3 shadow-public-card"
      transition:slide={{ duration: 280 }}
    >
      <p class="m-0 flex min-w-0 items-center gap-2 font-display text-[12px] font-bold text-[#0F172A]">
        <span class="h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden="true"></span>
        <span class="truncate">Lookup complete</span>
      </p>
      <button
        type="button"
        class="inline-flex h-[38px] shrink-0 items-center justify-center gap-2 rounded-[10px] border border-[#EFECE6] bg-white px-3 font-display text-[12px] font-bold text-[#0F172A] shadow-[0_2px_8px_rgba(15,23,42,0.08)] hover:text-brand"
        on:click={searchAgain}
      >
        <Search size={14} aria-hidden="true" />
        Search again
      </button>
    </div>
  {/if}

  {#if result}
    <section
      bind:this={resultSection}
      class="scroll-mt-28 rounded-2xl border border-paper-border bg-white p-5 shadow-public-card md:p-8"
    >
      <div class="flex flex-col items-center text-center">
        <p class="m-0 text-[12px] font-bold uppercase tracking-wide text-brand">Tickets found</p>
        <h2 class="m-0 mt-1 font-display text-[22px] font-bold text-ink">
          {result.event?.name || "Your tickets"}
        </h2>
        <p class="m-0 mt-1 max-w-[360px] text-[13px] leading-5 text-ink-secondary">
          Show the QR code at the door. Download a copy if you want it saved.
        </p>
        {#if result.orderNumber}
          <p class="m-0 mt-2 font-mono text-[12px] text-ink-muted">
            Order {result.orderNumber}
          </p>
        {/if}
      </div>

      <div class="mt-5 flex flex-col gap-6">
        {#each tickets as ticket, index (ticket.orderItemId || index)}
          <article class="flex flex-col items-center gap-3">
            {#if tickets.length > 1}
              <p class="m-0 text-[12px] font-semibold text-ink-secondary">
                Ticket {index + 1} of {tickets.length}
                {#if ticket.ticketType}
                  · {ticket.ticketType}
                {/if}
              </p>
            {/if}

            {#if ticket.qrToken}
              <TicketLivePreview
                layout={previewLayout}
                eventName={result.event?.name || "Event"}
                eventDate={result.event?.date || ""}
                eventTime={result.event?.time || ""}
                eventLocation={result.event?.location || ""}
                ticketTypes={[{ name: ticket.ticketType || "Ticket" }]}
                ticketNumber={ticket.ticketNumber || result.orderNumber || ""}
                qrData={ticket.qrToken}
              />
              <button
                type="button"
                class="flex h-[46px] w-full max-w-[420px] cursor-pointer items-center justify-center gap-2 rounded-[13px] bg-brand font-display text-[14px] font-bold text-white shadow-[0_6px_18px_-4px_rgba(255,85,0,0.45)] transition-all hover:brightness-95 disabled:cursor-wait disabled:opacity-70"
                on:click={() => downloadTickets([ticket])}
                disabled={downloading}
              >
                <Download size={16} aria-hidden="true" />
                {downloading ? "Preparing download..." : "Download ticket"}
              </button>
            {:else}
              <p class="m-0 w-full rounded-xl bg-paper-cream px-3 py-2.5 text-center text-[13px] text-ink-secondary">
                This ticket is not ready to preview yet.
              </p>
            {/if}
          </article>
        {/each}
      </div>

      {#if downloadable.length > 1}
        <button
          type="button"
          class="mt-6 flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-paper-border bg-white text-[13px] font-semibold text-ink hover:border-brand disabled:cursor-wait disabled:opacity-70"
          on:click={() => downloadTickets(downloadable)}
          disabled={downloading}
        >
          <Download size={15} aria-hidden="true" />
          {downloading ? "Preparing download..." : "Download tickets"}
        </button>
      {/if}
    </section>
  {/if}
</div>
