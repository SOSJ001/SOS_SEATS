<script>
  // @ts-nocheck
  /** Free-ticket confirm. Submission stays on the page. */
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import Check from "lucide-svelte/icons/check";
  import Ticket from "lucide-svelte/icons/ticket";
  import LegalConsentNote from "$lib/components/legal/LegalConsentNote.svelte";

  export let eventName = "";
  export let ticketTypeLabel = "";
  export let ticketQty = 0;
  /** Session username handle, without a leading @. */
  export let userName = "";
  export let loading = false;
  /** @type {() => void} */
  export let onClaim = () => {};
</script>

<div class="flex w-full min-w-0 flex-col items-center">
  <span class="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-brand">
    <Ticket size={12} aria-hidden="true" />
    Free ticket claim
  </span>
  <h2 class="m-0 mt-3.5 text-center font-display text-[25px] font-extrabold leading-tight tracking-[-0.025em] text-[#0F172A]">
    Claim Ticket
  </h2>
  <p class="m-0 mt-1.5 max-w-[320px] text-center text-[13px] leading-[1.45] text-[#64748B]">
    Confirm your free pass below. Your entry QR will be issued immediately to
    <span class="font-semibold text-[#334155]">My Tickets</span>.
  </p>

  <div class="mt-5 w-full rounded-[16px] border border-[#ECE9E2] bg-[#FAF9F6] p-4">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="m-0 text-[11px] font-semibold text-[#64748B]">You are claiming a ticket for</p>
        <p class="m-0 mt-1 font-display text-[19px] font-extrabold tracking-tight text-[#0F172A]">{eventName}</p>
      </div>
      <span class="shrink-0 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold tabular-nums text-emerald-700">
        NLe 0.00
      </span>
    </div>
    {#if ticketTypeLabel && ticketQty > 0}
      <div class="mt-3 flex items-center justify-between gap-3 border-t border-dashed border-[#DFDCD4] pt-3">
        <span class="inline-flex min-w-0 items-center rounded-full border border-brand/30 bg-brand-soft px-2.5 py-1 text-[11px] font-bold tracking-wide text-brand">
          <span class="truncate">{ticketTypeLabel} • Qty: {ticketQty}</span>
        </span>
        <span class="shrink-0 text-[11.5px] font-medium text-[#64748B]">Instant QR pass</span>
      </div>
    {/if}
  </div>

  <div class="mt-4 flex w-full items-center justify-between rounded-[12px] border border-[#E2E8F0]/80 bg-[#F8FAFC] px-3.5 py-2.5 text-[12px]">
    <span class="text-[#64748B]">Signed in as</span>
    <span class="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
      <span class="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true"></span>
      {userName ? `@${userName}` : "Signed in"}
    </span>
  </div>

  <button
    type="button"
    disabled={loading}
    class="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[13px] bg-brand font-display text-[14.5px] font-bold text-white shadow-[0_6px_18px_-4px_rgba(255,85,0,0.45)] transition-all hover:brightness-95 active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-50"
    on:click={onClaim}
  >
    {loading ? "Claiming…" : "Claim Ticket"}
    {#if !loading}
      <ArrowRight size={16} />
    {/if}
  </button>
  <LegalConsentNote action="claiming" tone="text-[#94A3B8]" class="mt-3 text-center" />

  <div class="mt-5 w-full border-t border-[#F1F5F9] pt-4">
    <div class="flex items-start gap-2.5 rounded-[13px] border border-emerald-200/80 bg-emerald-50/80 px-3.5 py-3 text-left">
      <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <Check size={14} />
      </span>
      <p class="m-0 text-[11.5px] leading-[1.45] text-emerald-900/90">
        <span class="font-semibold text-emerald-950">No payment needed. No booking fee.</span>
        Your ticket appears immediately on the next screen. Tap
        <span class="font-semibold">Show entry QR</span>
        at the door.
      </p>
    </div>
  </div>
</div>
