<script>
  // @ts-nocheck
  /**
   * Marketplace paid MM checkout. The payment-code step uses the same
   * phone sheet and desktop panel as the form.
   */
  import { onMount, onDestroy } from "svelte";
  import { fly } from "svelte/transition";
  import ArrowLeft from "lucide-svelte/icons/arrow-left";
  import { page } from "$app/stores";
  import { goto, invalidateAll } from "$app/navigation";
  import {
    handleMobileMoneyPaymentWithCode,
  } from "$lib/orangeMoneyPayment";
  import { monimeService } from "$lib/monime";
  import { calculateBookingFee } from "$lib/fees";
  import { formatHeroDateTime } from "$lib/utils/formatHeroDateTime.js";
  import { walletStore, web3UserStore, showToast } from "$lib/store";
  import AuthWordmark from "$lib/components/auth/AuthWordmark.svelte";
  import CheckoutEventHero from "$lib/components/checkout/CheckoutEventHero.svelte";
  import CheckoutFormCard from "$lib/components/checkout/CheckoutFormCard.svelte";
  import CheckoutPaymentCodeCard from "$lib/components/checkout/CheckoutPaymentCodeCard.svelte";
  import CheckoutTransactionDeclinedCard from "$lib/components/checkout/CheckoutTransactionDeclinedCard.svelte";
  import MobileCheckoutEventBanner from "$lib/components/checkout/MobileCheckoutEventBanner.svelte";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { STEP_SHARE } from "$lib/share/meta.js";

  const STORAGE_KEY = "sos_mm_checkout";
  const PAYMENT_METHODS = ["orange_money", "afrimoney"];
  const ORDER_WAIT_MAX_MS = 90_000;
  const ORDER_WAIT_INTERVAL_MS = 2000;

  export let data;

  $: eventId = $page.params.eventId;
  $: eventHref = `/marketplace/eventDetails/${eventId}`;
  $: event = data?.event || null;
  $: ticketTypes = data?.ticketTypes || [];

  let selectedTickets = {};
  let ready = false;
  let paymentMethod = "orange_money";
  let phone = "";
  let buyerName = "";
  let creating = false;
  let quotedMethod = "";
  let storingQuote = false;
  $: guestCheckout = Boolean(data?.guest);
  $: if (ready && paymentMethod && paymentMethod !== quotedMethod) {
    quotedMethod = paymentMethod;
    storeQuote();
  }

  /** @type {null | {
   *   paymentCodeId: string,
   *   ussdCode: string,
   *   amount: number,
   *   paymentMethod: string,
   *   purchaseData: object
   * }} */
  let pendingPayment = null;
  /** @type {null | { amountLabel: string, reason: string, orderId: string }} */
  let failedPayment = null;
  let paymentStatus = "idle"; // idle | pending | completed | error | expired | failed
  let isProcessingPayment = false;
  let cancelingPayment = false;
  /** Seconds left on the payment code (Monime duration: 30m). */
  let timeRemaining = 0;
  /** @type {ReturnType<typeof setInterval> | null} */
  let pollingInterval = null;
  /** @type {ReturnType<typeof setInterval> | null} */
  let timeInterval = null;

  const PAYMENT_CODE_TTL_SECONDS = 30 * 60;

  $: connectedWalletAddress = $walletStore?.address || null;
  $: web3User = $web3UserStore?.user || null;

  $: heroDateTime = formatHeroDateTime(event?.dateRaw, event?.time);
  $: heroVenue = (event?.location || event?.venue || "").trim();
  $: orderRef = deriveOrderRef(event?.name, eventId);

  $: carrierLabel =
    pendingPayment?.paymentMethod === "afrimoney"
      ? "Afrimoney"
      : "Orange Money";

  $: lineItems = ticketTypes
    .filter((t) => (selectedTickets[t.id] || 0) > 0)
    .map((t) => {
      const quantity = selectedTickets[t.id] || 0;
      return {
        name: t.name,
        quantity,
        lineTotal: t.price * quantity,
      };
    });

  $: baseTotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
  $: bookingFee = calculateBookingFee(baseTotal);
  $: totalWithFee = baseTotal + bookingFee;
  $: totalSelected = Object.values(selectedTickets).reduce(
    (sum, qty) => sum + (qty || 0),
    0
  );

  function bounceToEvent() {
    goto(`/marketplace/eventDetails/${eventId}`);
  }

  /** Session expired at Generate: keep the form, then send the buyer to account choice. */
  function goToAccountChoice() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) : {};
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...saved,
          eventId,
          selectedTickets,
          paymentMethod,
          phone: phone.trim(),
          buyerName: buyerName.trim(),
        })
      );
    } catch {
      /* ignore */
    }
    goto(`/marketplace/eventDetails/${eventId}/account?intent=checkout`);
  }

  /** Server rejected the quote (409) before any payment code was created. */
  async function handleQuoteRejected(result) {
    const message =
      result.apiMessage || "Ticket details changed. Please review and try again.";
    if (result.code === "price_changed") {
      showToast("warning", "Price updated", message);
      await invalidateAll();
      return;
    }
    showToast("warning", "Ticket unavailable", message);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    bounceToEvent();
  }

  function deriveOrderRef(name, id) {
    const words = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    let initials = words
      .map((w) => w[0])
      .join("")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 3);
    if (!initials) initials = "ORD";
    const digits = String(id || "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(-4)
      .toUpperCase();
    const suffix = digits.padStart(4, "0");
    return `#${initials}-${suffix}`;
  }

  function formatNle(n) {
    return Number(n || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function showFailedPayment(reason) {
    const amount = pendingPayment?.amount ?? totalWithFee;
    failedPayment = {
      amountLabel: `NLe ${formatNle(amount)}`,
      reason,
      orderId: orderRef,
    };
    clearPending();
  }

  function clearFailedPayment() {
    failedPayment = null;
    paymentStatus = "idle";
  }

  function handleFailedTryAgain() {
    clearFailedPayment();
  }

  function handleFailedChooseMethod() {
    clearFailedPayment();
  }

  function stopPolling() {
    if (pollingInterval) {
      clearInterval(pollingInterval);
      pollingInterval = null;
    }
  }

  function stopCountdown() {
    if (timeInterval) {
      clearInterval(timeInterval);
      timeInterval = null;
    }
  }

  function startCountdown(seconds = PAYMENT_CODE_TTL_SECONDS) {
    stopCountdown();
    timeRemaining = Math.max(0, Math.floor(seconds));
    timeInterval = setInterval(() => {
      if (timeRemaining > 0) {
        timeRemaining -= 1;
        return;
      }
      stopCountdown();
      if (paymentStatus === "pending" && pendingPayment) {
        paymentStatus = "expired";
        stopPolling();
        showFailedPayment("Payment code expired");
      }
    }, 1000);
  }

  function clearPending() {
    stopPolling();
    stopCountdown();
    pendingPayment = null;
    paymentStatus = "idle";
    isProcessingPayment = false;
    cancelingPayment = false;
    timeRemaining = 0;
  }

  async function handleCancelPending() {
    if (cancelingPayment || !pendingPayment || isProcessingPayment) return;
    cancelingPayment = true;
    const codeId = pendingPayment.paymentCodeId;
    try {
      if (codeId) {
        await monimeService.cancelPaymentCode(codeId);
      }
    } catch (err) {
      cancelingPayment = false;
      showToast(
        "error",
        "Could not cancel",
        err instanceof Error
          ? err.message
          : "This payment code is still active. Finish it or wait for it to expire."
      );
      return;
    }
    clearPending();
    showToast(
      "info",
      "Payment canceled",
      "You can generate a new payment code when ready."
    );
  }

  function startPolling() {
    stopPolling();
    paymentStatus = "pending";
    isProcessingPayment = false;
    startCountdown(PAYMENT_CODE_TTL_SECONDS);
    checkPaymentStatus();
    pollingInterval = setInterval(checkPaymentStatus, 3000);
  }

  async function waitForWebhookOrder(paymentCodeId, method) {
    const started = Date.now();
    while (Date.now() - started < ORDER_WAIT_MAX_MS) {
      try {
        const params = new URLSearchParams({
          eventId: String(eventId || ""),
          transactionId: paymentCodeId,
          paymentMethod: method || "orange_money",
        });
        const res = await fetch(`/api/orders/by-payment?${params.toString()}`);
        const body = await res.json().catch(() => ({}));
        if (res.ok && body.success && body.found && body.orderId) {
          return { ok: true, orderId: body.orderId };
        }
        if (res.status === 403) {
          return { ok: false, error: "Order ownership mismatch" };
        }
        if (res.ok && body.paidNoTickets) {
          return {
            ok: false,
            error:
              "Payment received but your tickets could not be created. See Payments in My Tickets.",
          };
        }
      } catch (err) {
        console.error("Order wait poll error:", err);
      }
      await new Promise((r) => setTimeout(r, ORDER_WAIT_INTERVAL_MS));
    }
    return {
      ok: false,
      error:
        guestCheckout
          ? "Payment received but tickets are still being created. Keep this page open."
          : "Payment received but tickets are still being created. Sign in later to see My Tickets.",
    };
  }

  async function checkPaymentStatus() {
    if (
      !pendingPayment?.paymentCodeId ||
      paymentStatus !== "pending" ||
      isProcessingPayment
    ) {
      return;
    }

    try {
      const status = await monimeService.getPaymentCodeStatus(
        pendingPayment.paymentCodeId
      );

      if (status.status === "completed") {
        if (isProcessingPayment) return;
        isProcessingPayment = true;
        paymentStatus = "completed";
        stopPolling();

        // Webhook is fulfill truth (5.4); wait for order by payment code id
        const waited = await waitForWebhookOrder(
          pendingPayment.paymentCodeId,
          pendingPayment.paymentMethod
        );

        if (waited.ok) {
          showToast(
            "success",
            "Payment Successful!",
            "Your tickets have been purchased successfully."
          );
          try {
            sessionStorage.removeItem(STORAGE_KEY);
          } catch {
            /* ignore */
          }
          const orderId = waited.orderId;
          clearPending();
          if (orderId) {
            goto(
              `/marketplace/eventDetails/${eventId}/checkout/success?orderId=${orderId}`
            );
          }
        } else {
          isProcessingPayment = false;
          paymentStatus = "error";
          showFailedPayment(waited.error || "Could not create order");
        }
      } else if (
        status.status === "cancelled" ||
        status.status === "expired" ||
        status.status === "failed"
      ) {
        paymentStatus = status.status;
        stopPolling();
        if (status.status === "failed") {
          showFailedPayment("Insufficient balance or timeout");
        } else if (status.status === "expired") {
          showFailedPayment("Payment code expired");
        } else {
          clearPending();
        }
      }
    } catch (error) {
      console.error("Payment status check error:", error);
    }
  }

  async function storeQuote() {
    const { totalPrice } = buildTicketDetails();
    if (totalPrice <= 0 || storingQuote) return;
    storingQuote = true;
    const fee = calculateBookingFee(totalPrice);
    try {
      await fetch("/api/checkout/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          selectedTickets,
          paymentMethod,
          amount: {
            currency: "SLE",
            value: Math.round((totalPrice + fee) * 100),
          },
        }),
      });
    } catch {
      /* quote store is retried when the payment code is created */
    } finally {
      storingQuote = false;
    }
  }

  onMount(() => {
    try {
      const pending = data?.pendingHold;
      const raw = sessionStorage.getItem(STORAGE_KEY);
      let parsed = null;
      if (pending?.selectedTickets) {
        parsed = {
          ...(raw ? JSON.parse(raw) : {}),
          eventId,
          selectedTickets: pending.selectedTickets,
          paymentMethod: pending.paymentMethod,
        };
      } else if (raw) {
        parsed = JSON.parse(raw);
      }
      if (!parsed) {
        bounceToEvent();
        return;
      }
      if (
        !parsed ||
        parsed.eventId !== eventId ||
        !parsed.selectedTickets ||
        typeof parsed.selectedTickets !== "object"
      ) {
        sessionStorage.removeItem(STORAGE_KEY);
        bounceToEvent();
        return;
      }

      selectedTickets = parsed.selectedTickets;
      const qty = Object.values(selectedTickets).reduce(
        (sum, n) => sum + (n || 0),
        0
      );
      const paid = ticketTypes.reduce((sum, t) => {
        const q = selectedTickets[t.id] || 0;
        return sum + (t.price > 0 ? q : 0);
      }, 0);

      if (qty !== 1 || paid < 1 || baseTotalFromSelection(selectedTickets) <= 0) {
        sessionStorage.removeItem(STORAGE_KEY);
        bounceToEvent();
        return;
      }

      const soldOut = ticketTypes.some(
        (t) => (selectedTickets[t.id] || 0) > (t.available_quantity ?? 0)
      );
      if (soldOut) {
        showToast(
          "warning",
          "Ticket unavailable",
          "Your selected ticket is no longer available."
        );
        sessionStorage.removeItem(STORAGE_KEY);
        bounceToEvent();
        return;
      }

      if (PAYMENT_METHODS.includes(parsed.paymentMethod)) {
        paymentMethod = parsed.paymentMethod;
      }
      if (typeof parsed.phone === "string" && parsed.phone) {
        phone = parsed.phone;
      }
      if (typeof parsed.buyerName === "string" && parsed.buyerName) {
        buyerName = parsed.buyerName;
      }

      ready = true;
      quotedMethod = paymentMethod;
      storeQuote();
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
      bounceToEvent();
    }
  });

  onDestroy(() => {
    stopPolling();
    stopCountdown();
  });

  function baseTotalFromSelection(selection) {
    return ticketTypes.reduce((total, ticket) => {
      return total + ticket.price * (selection[ticket.id] || 0);
    }, 0);
  }

  function buildTicketDetails() {
    let totalPrice = 0;
    const ticketDetails = [];
    for (const [ticketTypeId, quantity] of Object.entries(selectedTickets)) {
      if (quantity > 0) {
        const ticketType = ticketTypes.find((t) => t.id === ticketTypeId);
        if (ticketType) {
          totalPrice += ticketType.price * quantity;
          ticketDetails.push({
            id: ticketType.id,
            name: ticketType.name,
            price: ticketType.price,
            quantity,
          });
        }
      }
    }
    return { totalPrice, ticketDetails };
  }

  async function handleGenerate() {
    if (creating || !event || pendingPayment) return;

    if (guestCheckout && buyerName.trim().length < 2) {
      showToast("error", "Name required", "Enter your name to continue.");
      return;
    }

    if (!phone.trim()) {
      showToast(
        "error",
        "Phone required",
        "Enter a mobile money phone number."
      );
      return;
    }

    if (totalSelected !== 1) {
      showToast(
        "warning",
        "Mobile Money Limitation",
        "Mobile money payments are currently limited to 1 ticket per order. Please select only 1 ticket."
      );
      return;
    }

    creating = true;
    try {
      showToast("info", "Setting up payment", "Creating payment code…");
      const { totalPrice, ticketDetails } = buildTicketDetails();
      if (totalPrice <= 0) {
        throw new Error("Invalid ticket selection");
      }
      const fee = calculateBookingFee(totalPrice);
      const total = totalPrice + fee;
      const ticketName = guestCheckout
        ? buyerName.trim()
        : data?.userName ||
          web3User?.username ||
          web3User?.display_name ||
          "Guest User";

      const purchaseData = {
        eventId,
        eventName: event?.name || "Event",
        selectedTickets,
        totalAmount: totalPrice,
        ticketDetails,
        buyerInfo: {
          wallet_address: connectedWalletAddress || undefined,
          name: ticketName,
          username: data?.userName || web3User?.username || undefined,
          phone: phone.trim(),
        },
      };

      const result = await handleMobileMoneyPaymentWithCode(
        purchaseData,
        paymentMethod
      );

      if (result.success && result.paymentCodeId && result.ussdCode) {
        pendingPayment = {
          paymentCodeId: result.paymentCodeId,
          ussdCode: result.ussdCode,
          amount: total,
          paymentMethod,
          purchaseData,
        };
        startPolling();
      } else if (result.status === 401) {
        if (guestCheckout) {
          showToast(
            "error",
            "Checkout interrupted",
            "Refresh the page and generate the payment code again."
          );
        } else {
          goToAccountChoice();
        }
      } else if (result.code === "previous_code_active") {
        const resumedMethod = result.paymentMethod || paymentMethod;
        if (
          result.paymentCodeId &&
          result.ussdCode &&
          resumedMethod === paymentMethod
        ) {
          pendingPayment = {
            paymentCodeId: result.paymentCodeId,
            ussdCode: result.ussdCode,
            amount: total,
            paymentMethod: resumedMethod,
            purchaseData,
          };
          startPolling();
          const seconds = Number(result.expiresInSeconds);
          if (Number.isFinite(seconds) && seconds > 0) startCountdown(seconds);
        } else {
          showToast(
            "warning",
            "Payment still active",
            result.apiMessage ||
              "Your previous payment code is still active. Finish that payment or wait for it to expire, then try again."
          );
        }
      } else if (result.status === 409) {
        await handleQuoteRejected(result);
      } else if (result.code === "phone_provider_mismatch") {
        showToast(
          "error",
          "Number does not match",
          result.apiMessage ||
            result.error ||
            "This number does not match the selected payment method."
        );
      } else {
        throw new Error(result.error || "Failed to create payment code");
      }
    } catch (err) {
      showToast(
        "error",
        "Payment Setup Failed",
        `Failed to setup payment: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      creating = false;
    }
  }
</script>

<ShareMeta title={STEP_SHARE.checkout.title} description={STEP_SHARE.checkout.description} />

{#if !event}
  <div class="flex h-full min-h-0 items-center justify-center bg-paper p-8">
    <div class="max-w-md rounded-2xl border border-paper-border bg-white p-8 text-center">
      <h1 class="m-0 text-xl font-bold text-ink">Checkout unavailable</h1>
      <p class="mt-2 text-sm text-ink-secondary">This event was not found.</p>
      <a
        href="/marketplace"
        class="mt-6 inline-flex rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white no-underline"
      >
        Back to Marketplace
      </a>
    </div>
  </div>
{:else if ready && failedPayment}
  <div class="flex h-full min-h-0 w-full min-w-0 flex-col bg-[#FAF9F6] text-ink lg:hidden">
    <MobileCheckoutEventBanner image={event.image} {eventHref} />
    <div
      class="relative z-20 -mt-5 min-h-0 flex-1 overflow-y-auto rounded-t-[28px] bg-white px-5 pb-8 pt-6 shadow-[0_-8px_30px_rgba(15,23,42,0.14)]"
    >
      <CheckoutTransactionDeclinedCard
        eventName={event.name}
        amountLabel={failedPayment.amountLabel}
        reason={failedPayment.reason}
        orderId={failedPayment.orderId}
        onTryAgain={handleFailedTryAgain}
        onChooseMethod={handleFailedChooseMethod}
      />
    </div>
  </div>

  <div class="hidden h-full min-h-0 text-ink lg:flex">
    <div class="contents">
      <CheckoutEventHero
        badge="PAYMENT FAILED"
        badgeVariant="danger"
        title={event.name}
        date={heroDateTime}
        location={heroVenue}
        image={event.image}
        fillParent
      />
    </div>

    <div
      class="flex h-full min-h-0 w-1/2 flex-col"
      style="background-color: #FAF9F6; background-image: radial-gradient(#E3E0D8 1.15px, transparent 1.15px); background-size: 20px 20px;"
    >
      <div class="relative z-20 flex shrink-0 items-center justify-between gap-4 px-10 pt-8">
        <AuthWordmark />
        <a
          href={eventHref}
          class="group inline-flex items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#475569] no-underline hover:border-[#CBD5E1] hover:text-[#0F172A]"
        >
          <ArrowLeft size={14} class="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
          Back to event
        </a>
      </div>
      <div class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 py-6">
        <div
          class="my-auto w-full max-w-[444px] rounded-[24px] border border-[#EFECE6] bg-white px-8 py-8 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.08),0_4px_16px_-4px_rgba(15,23,42,0.03)]"
          in:fly={{ y: 6, duration: 240 }}
        >
          <CheckoutTransactionDeclinedCard
            eventName={event.name}
            amountLabel={failedPayment.amountLabel}
            reason={failedPayment.reason}
            orderId={failedPayment.orderId}
            onTryAgain={handleFailedTryAgain}
            onChooseMethod={handleFailedChooseMethod}
          />
        </div>
      </div>
    </div>
  </div>
{:else if ready && pendingPayment}
  <div class="flex h-full min-h-0 w-full min-w-0 flex-col bg-[#FAF9F6] text-ink lg:hidden">
    <MobileCheckoutEventBanner image={event.image} {eventHref} />
    <div
      class="relative z-20 -mt-5 min-h-0 flex-1 overflow-y-auto rounded-t-[28px] bg-white px-5 pb-8 pt-6 shadow-[0_-8px_30px_rgba(15,23,42,0.14)]"
    >
      <CheckoutPaymentCodeCard
        ussdCode={pendingPayment.ussdCode}
        transactionRef={pendingPayment.paymentCodeId}
        carrier={carrierLabel}
        {timeRemaining}
        canceling={cancelingPayment}
        onCancel={handleCancelPending}
      />
    </div>
  </div>

  <div class="hidden h-full min-h-0 text-ink lg:flex">
    <div class="contents">
      <CheckoutEventHero
        badge="Processing"
        title={event.name}
        date={heroDateTime}
        location={heroVenue}
        image={event.image}
        fillParent
      />
    </div>

    <div
      class="flex h-full min-h-0 w-1/2 flex-col"
      style="background-color: #FAF9F6; background-image: radial-gradient(#E3E0D8 1.15px, transparent 1.15px); background-size: 20px 20px;"
    >
      <div class="relative z-20 flex shrink-0 items-center justify-between gap-4 px-10 pt-8">
        <AuthWordmark />
        <a
          href={eventHref}
          class="group inline-flex items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#475569] no-underline hover:border-[#CBD5E1] hover:text-[#0F172A]"
        >
          <ArrowLeft size={14} class="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
          Back to event
        </a>
      </div>
      <div class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 py-6">
        <div
          class="my-auto w-full max-w-[444px] rounded-[24px] border border-[#EFECE6] bg-white px-8 py-8 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.08),0_4px_16px_-4px_rgba(15,23,42,0.03)]"
          in:fly={{ y: 6, duration: 240 }}
        >
          <CheckoutPaymentCodeCard
            ussdCode={pendingPayment.ussdCode}
            transactionRef={pendingPayment.paymentCodeId}
            carrier={carrierLabel}
            {timeRemaining}
            canceling={cancelingPayment}
            onCancel={handleCancelPending}
          />
        </div>
      </div>
    </div>
  </div>
{:else if ready}
  <div class="flex h-full min-h-0 w-full min-w-0 flex-col bg-[#FAF9F6] text-ink lg:hidden">
    <MobileCheckoutEventBanner image={event.image} {eventHref} />
    <div
      class="relative z-20 -mt-5 min-h-0 flex-1 overflow-y-auto rounded-t-[28px] bg-white px-5 pb-8 pt-6 shadow-[0_-8px_30px_rgba(15,23,42,0.14)]"
    >
      <CheckoutFormCard
        {lineItems}
        {bookingFee}
        {totalWithFee}
        bind:paymentMethod
        bind:phone
        bind:buyerName
        showBuyerName={guestCheckout}
        loading={creating}
        onGenerate={handleGenerate}
      />
    </div>
  </div>

  <div class="hidden h-full min-h-0 text-ink lg:flex">
    <div class="contents">
      <CheckoutEventHero
        badge="PAY NOW"
        title={event.name}
        date={heroDateTime}
        location={heroVenue}
        image={event.image}
        fillParent
      />
    </div>

    <div
      class="flex h-full min-h-0 w-1/2 flex-col"
      style="background-color: #FAF9F6; background-image: radial-gradient(#E3E0D8 1.15px, transparent 1.15px); background-size: 20px 20px;"
    >
      <div class="relative z-20 flex shrink-0 items-center justify-between gap-4 px-10 pt-8">
        <AuthWordmark />
        <a
          href={eventHref}
          class="group inline-flex items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#475569] no-underline hover:border-[#CBD5E1] hover:text-[#0F172A]"
        >
          <ArrowLeft size={14} class="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
          Back to event
        </a>
      </div>
      <div class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 py-6">
        <div
          class="my-auto w-full max-w-[444px] rounded-[24px] border border-[#EFECE6] bg-white px-8 py-8 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.08),0_4px_16px_-4px_rgba(15,23,42,0.03)]"
          in:fly={{ y: 6, duration: 240 }}
        >
          <CheckoutFormCard
            {lineItems}
            {bookingFee}
            {totalWithFee}
            bind:paymentMethod
            bind:phone
            bind:buyerName
            showBuyerName={guestCheckout}
            loading={creating}
            onGenerate={handleGenerate}
          />
        </div>
      </div>
    </div>
  </div>
{/if}
