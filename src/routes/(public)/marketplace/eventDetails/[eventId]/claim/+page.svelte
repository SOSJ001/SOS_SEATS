<script>
  // @ts-nocheck
  /**
   * Marketplace free claim. The confirm step uses the same phone sheet and
   * desktop panel as the account gate.
   */
  import { onMount } from "svelte";
  import { fly } from "svelte/transition";
  import ArrowLeft from "lucide-svelte/icons/arrow-left";
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import { claimFreeTickets } from "$lib/supabase";
  import { showToast } from "$lib/store";
  import { formatHeroDateTime } from "$lib/utils/formatHeroDateTime.js";
  import AuthWordmark from "$lib/components/auth/AuthWordmark.svelte";
  import ClaimConfirmCard from "$lib/components/checkout/ClaimConfirmCard.svelte";
  import CheckoutEventHero from "$lib/components/checkout/CheckoutEventHero.svelte";
  import MobileCheckoutEventBanner from "$lib/components/checkout/MobileCheckoutEventBanner.svelte";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { STEP_SHARE } from "$lib/share/meta.js";

  const STORAGE_KEY = "sos_free_claim";

  export let data;

  $: eventId = $page.params.eventId;
  $: event = data?.event || null;
  $: ticketTypes = data?.ticketTypes || [];

  let selectedTickets = {};
  let ready = false;
  let claiming = false;

  $: heroDateTime = formatHeroDateTime(event?.dateRaw, event?.time);
  $: heroVenue = (event?.location || event?.venue || "").trim();
  $: eventHref = `/marketplace/eventDetails/${event?.id || eventId}`;
  $: badgeInfo = buildBadgeInfo(selectedTickets, ticketTypes);

  function bounceToEvent() {
    goto(`/marketplace/eventDetails/${eventId}`);
  }

  function buildBadgeInfo(selection, types) {
    const selected = types.filter((t) => (selection[t.id] || 0) > 0);
    if (selected.length === 0) return { label: "", qty: 0 };
    const totalQty = selected.reduce(
      (sum, t) => sum + (selection[t.id] || 0),
      0
    );
    if (selected.length === 1) {
      return { label: selected[0].name, qty: totalQty };
    }
    return { label: `${selected.length} types`, qty: totalQty };
  }

  function isFreeOnlySelection(selection, types) {
    let freeQty = 0;
    let paidQty = 0;
    for (const t of types) {
      const qty = selection[t.id] || 0;
      if (qty <= 0) continue;
      if (t.price > 0) paidQty += qty;
      else freeQty += qty;
    }
    return freeQty > 0 && paidQty === 0;
  }

  onMount(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) {
        bounceToEvent();
        return;
      }
      const parsed = JSON.parse(raw);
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
      if (!isFreeOnlySelection(selectedTickets, ticketTypes)) {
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

      ready = true;
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
      bounceToEvent();
    }
  });

  async function handleClaim() {
    if (claiming || !event) return;
    claiming = true;
    try {
      showToast("info", "Processing Claim", "Creating your free tickets…");
      const result = await claimFreeTickets(event.id, selectedTickets, {
        id: data.userId,
        email: null,
        wallet_address: data.walletAddress || null,
        username: data.userName || undefined,
        name: data.userName || "Guest",
      });

      if (result.success && result.orderId) {
        try {
          sessionStorage.removeItem(STORAGE_KEY);
        } catch {
          /* ignore */
        }
        showToast(
          "success",
          "Free Tickets Claimed",
          `Successfully claimed ${result.ticketsClaimed} ticket(s)!`
        );
        goto(
          `/marketplace/eventDetails/${event.id}/claim/success?orderId=${result.orderId}`
        );
      } else if (result.status === 401) {
        goto(`/marketplace/eventDetails/${event.id}/account?intent=claim`);
      } else {
        throw new Error(result.error || "Failed to claim tickets");
      }
    } catch (err) {
      showToast(
        "error",
        "Claim Failed",
        `Failed to claim tickets: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      claiming = false;
    }
  }
</script>

<ShareMeta title={STEP_SHARE.claim.title} description={STEP_SHARE.claim.description} />

{#if !event}
  <div class="flex min-h-screen items-center justify-center bg-paper p-8">
    <div class="max-w-md rounded-2xl border border-paper-border bg-white p-8 text-center">
      <h1 class="m-0 text-xl font-bold text-ink">Claim unavailable</h1>
      <p class="mt-2 text-sm text-ink-secondary">This event was not found.</p>
      <a
        href="/marketplace"
        class="mt-6 inline-flex rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white no-underline"
      >
        Back to Marketplace
      </a>
    </div>
  </div>
{:else if ready}
  <div class="flex min-h-screen w-full min-w-0 flex-col bg-[#FAF9F6] text-ink lg:hidden">
    <MobileCheckoutEventBanner image={event.image} {eventHref} />
    <div
      class="relative z-20 -mt-5 min-w-0 flex-1 rounded-t-[28px] bg-white px-5 pb-8 pt-6 shadow-[0_-8px_30px_rgba(15,23,42,0.14)]"
    >
      <ClaimConfirmCard
        eventName={event.name}
        ticketTypeLabel={badgeInfo.label}
        ticketQty={badgeInfo.qty}
        userName={data.userName || ""}
        loading={claiming}
        onClaim={handleClaim}
      />
    </div>
  </div>

  <div class="hidden h-full min-h-0 text-ink lg:flex">
    <div class="contents">
      <CheckoutEventHero
        badge="FREE TICKET EVENT"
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
          <ClaimConfirmCard
            eventName={event.name}
            ticketTypeLabel={badgeInfo.label}
            ticketQty={badgeInfo.qty}
            userName={data.userName || ""}
            loading={claiming}
            onClaim={handleClaim}
          />
        </div>
      </div>
    </div>
  </div>
{/if}
