<script>
  // @ts-nocheck
  /**
   * Checkout account choice. Guests land here from checkout or claim; auth returns them via `next`.
   * The public top bar is already off. The event-detail shell is off for this path.
   */
  import { fly } from "svelte/transition";
  import ArrowLeft from "lucide-svelte/icons/arrow-left";
  import { authSearchParams } from "$lib/auth/postAuthRedirect.js";
  import { formatHeroDateTime } from "$lib/utils/formatHeroDateTime.js";
  import AuthWordmark from "$lib/components/auth/AuthWordmark.svelte";
  import CheckoutAccountGateCard from "$lib/components/checkout/CheckoutAccountGateCard.svelte";
  import CheckoutEventHero from "$lib/components/checkout/CheckoutEventHero.svelte";
  import MobileCheckoutEventBanner from "$lib/components/checkout/MobileCheckoutEventBanner.svelte";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { STEP_SHARE } from "$lib/share/meta.js";

  export let data;

  $: event = data.event;
  $: intent = data.intent;
  $: authQuery = authSearchParams({ next: data.target, role: "attendee" });
  $: createHref = `/sign-up/phone${authQuery}`;
  $: signInHref = `/sign-in/phone${authQuery}`;
  $: eventHref = `/marketplace/eventDetails/${event.id}`;
  $: heroDateTime = formatHeroDateTime(event.dateRaw, event.time);
  $: heroVenue = (event.location || event.venue || "").trim();
  $: share = intent === "claim" ? STEP_SHARE.continueClaim : STEP_SHARE.continueCheckout;
</script>

<ShareMeta title={share.title} description={share.description} />

<div class="flex min-h-screen w-full min-w-0 flex-col bg-[#FAF9F6] text-ink lg:hidden">
  <MobileCheckoutEventBanner image={event.image} {eventHref} />
  <div
    class="relative z-20 -mt-5 min-w-0 flex-1 rounded-t-[28px] bg-white px-5 pb-8 pt-6 shadow-[0_-8px_30px_rgba(15,23,42,0.14)]"
  >
    <CheckoutAccountGateCard {intent} {createHref} {signInHref} />
  </div>
</div>

<div class="hidden h-full min-h-0 text-ink lg:flex">
  <div class="contents">
    <CheckoutEventHero
      title={event.name}
      date={heroDateTime}
      location={heroVenue}
      image={event.image}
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
        class="my-auto w-full max-w-[444px] rounded-[24px] border border-[#EFECE6] bg-white px-8 py-9 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.08),0_4px_16px_-4px_rgba(15,23,42,0.03)]"
        in:fly={{ y: 6, duration: 240 }}
      >
        <CheckoutAccountGateCard {intent} {createHref} {signInHref} />
      </div>
    </div>
  </div>
</div>
