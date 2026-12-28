<script>
  // @ts-nocheck
  /** Paid confirmation. Same phone sheet and desktop panel as the checkout form. */
  import { fly } from "svelte/transition";
  import ArrowLeft from "lucide-svelte/icons/arrow-left";
  import AuthWordmark from "$lib/components/auth/AuthWordmark.svelte";
  import CheckoutEventHero from "$lib/components/checkout/CheckoutEventHero.svelte";
  import CheckoutPaymentConfirmedCard from "$lib/components/checkout/CheckoutPaymentConfirmedCard.svelte";
  import MobileCheckoutEventBanner from "$lib/components/checkout/MobileCheckoutEventBanner.svelte";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { STEP_SHARE } from "$lib/share/meta.js";
  import { formatHeroDateTime } from "$lib/utils/formatHeroDateTime.js";

  export let data;

  $: event = data.event;
  $: order = data.order;

  function formatNle(n) {
    return Number(n || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  $: heroDateTime = formatHeroDateTime(event?.dateRaw, event?.time, "Date TBD");
  $: heroVenue = (event?.location || event?.venue || "").trim();
  $: amountLabel = `NLe ${formatNle(order?.amount)}`;
  $: eventHref = event?.id
    ? `/marketplace/eventDetails/${event.id}`
    : "/marketplace";
  $: shareUrl = eventHref;
  $: guestCheckout = Boolean(data?.guest);
  $: tickets = order?.tickets || [];
</script>

<ShareMeta
  title={STEP_SHARE.paymentConfirmed.title}
  description={STEP_SHARE.paymentConfirmed.description}
/>

{#if !event || !order}
  <div class="flex h-full min-h-0 items-center justify-center bg-paper p-8">
    <div class="max-w-md rounded-2xl border border-paper-border bg-white p-8 text-center">
      <h1 class="m-0 text-xl font-bold text-ink">Success unavailable</h1>
      <p class="mt-2 text-sm text-ink-secondary">
        We could not load this order confirmation.
      </p>
      <a
        href="/marketplace"
        class="mt-6 inline-flex rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white no-underline"
      >
        Back to Marketplace
      </a>
    </div>
  </div>
{:else}
  <div class="flex h-full min-h-0 w-full min-w-0 flex-col bg-[#FAF9F6] text-ink lg:hidden">
    <MobileCheckoutEventBanner image={event.image} {eventHref} />
    <div
      class="relative z-20 -mt-5 min-h-0 flex-1 overflow-y-auto rounded-t-[28px] bg-white px-5 pb-8 pt-6 shadow-[0_-8px_30px_rgba(15,23,42,0.14)]"
    >
      <CheckoutPaymentConfirmedCard
        eventName={event.name}
        eventDate={event.dateRaw}
        eventTime={event.time}
        eventLocation={heroVenue}
        ticketTypes={order.ticketTypes}
        ticketCount={order.ticketCount}
        {amountLabel}
        amountTitle={order.amountTitle || "Amount Paid"}
        paymentMethod={order.paymentMethod}
        timestamp={order.timestamp}
        orderNumber={order.orderNumber}
        ticketDesignConfig={event.ticketDesignConfig}
        qrData={order.qrPayload}
        {tickets}
        guest={guestCheckout}
        {shareUrl}
      />
    </div>
  </div>

  <div class="hidden h-full min-h-0 text-ink lg:flex">
    <div class="contents">
      <CheckoutEventHero
        badge="TICKET SECURED"
        badgeVariant="brand"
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
          class="my-auto w-full max-w-[444px] rounded-[24px] border border-[#EFECE6] bg-white px-8 py-7 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.08),0_4px_16px_-4px_rgba(15,23,42,0.03)]"
          in:fly={{ y: 6, duration: 240 }}
        >
          <CheckoutPaymentConfirmedCard
            eventName={event.name}
            eventDate={event.dateRaw}
            eventTime={event.time}
            eventLocation={heroVenue}
            ticketTypes={order.ticketTypes}
            ticketCount={order.ticketCount}
            {amountLabel}
            amountTitle={order.amountTitle || "Amount Paid"}
            paymentMethod={order.paymentMethod}
            timestamp={order.timestamp}
            orderNumber={order.orderNumber}
            ticketDesignConfig={event.ticketDesignConfig}
            qrData={order.qrPayload}
            {tickets}
            guest={guestCheckout}
            {shareUrl}
          />
        </div>
      </div>
    </div>
  </div>
{/if}
