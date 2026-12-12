<script>
  // @ts-nocheck
  /** Declined Monime payment. Retry and method reset stay on the page. */
  import { LEGAL } from "$lib/legal/legalConfig.js";
  import Info from "lucide-svelte/icons/info";
  import RotateCcw from "lucide-svelte/icons/rotate-ccw";
  import X from "lucide-svelte/icons/x";

  export let eventName = "";
  export let amountLabel = "";
  export let reason = "Insufficient balance or timeout";
  export let orderId = "";
  /** @type {() => void} */
  export let onTryAgain = () => {};
  /** @type {() => void} */
  export let onChooseMethod = () => {};
</script>

<div class="flex w-full min-w-0 flex-col items-center">
  <div
    class="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-red-200 bg-red-50"
    aria-hidden="true"
  >
    <div
      class="flex h-10 w-10 items-center justify-center rounded-full border-[1.75px] border-red-500 bg-white text-red-600 shadow-sm"
    >
      <X size={16} />
    </div>
  </div>

  <h2
    class="m-0 mt-3.5 text-center font-display text-[24px] font-extrabold tracking-[-0.02em] text-red-600"
  >
    Transaction Declined
  </h2>
  <p class="m-0 mt-1 text-center text-[13px] leading-[1.45] text-[#64748B]">
    We were unable to process your transaction.
  </p>

  <div
    class="mt-5 w-full space-y-2.5 rounded-[16px] border border-[#ECE9E2] bg-[#FAF9F6] px-4 py-3.5 text-left text-[12.5px]"
  >
    <div class="flex items-center justify-between gap-3">
      <span class="text-[#64748B]">Event</span>
      <span class="min-w-0 truncate text-right font-semibold text-[#0F172A]">{eventName}</span>
    </div>
    <div class="flex items-center justify-between gap-3">
      <span class="text-[#64748B]">Amount</span>
      <span class="font-display text-[13.5px] font-extrabold tabular-nums text-[#0F172A]">{amountLabel}</span>
    </div>
    <div class="flex items-center justify-between gap-3">
      <span class="shrink-0 text-[#64748B]">Reason</span>
      <span class="text-right font-semibold text-brand">{reason}</span>
    </div>
    <div class="flex items-center justify-between gap-3 border-t border-dashed border-[#DFDCD4] pt-2.5">
      <span class="text-[#64748B]">Order ID</span>
      <span class="min-w-0 truncate font-mono font-bold text-[#0F172A]">{orderId}</span>
    </div>
  </div>

  <div
    class="mt-4 flex w-full items-start gap-2.5 rounded-[14px] border border-[#E8E5DD] bg-[#F8F7F4] px-4 py-3 text-left"
  >
    <span
      class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700"
      aria-hidden="true"
    >
      <Info size={14} />
    </span>
    <div class="min-w-0">
      <p class="m-0 text-[12px] font-bold text-[#0F172A]">Helpful note</p>
      <p class="m-0 mt-0.5 text-[11.5px] leading-[1.45] text-[#64748B]">
        Please ensure your mobile wallet has sufficient funds and make sure to authorize the payment prompt within 60 seconds of receiving it.
      </p>
    </div>
  </div>

  <button
    type="button"
    class="mt-5 flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[13px] bg-brand font-display text-[14px] font-bold text-white shadow-[0_6px_18px_-4px_rgba(255,85,0,0.45)] transition-all hover:brightness-95 active:scale-[0.995]"
    on:click={onTryAgain}
  >
    <RotateCcw size={16} aria-hidden="true" />
    Try Again
  </button>

  <div class="my-3 flex w-full items-center gap-3">
    <span class="h-px flex-1 bg-[#E2E8F0]" aria-hidden="true"></span>
    <span class="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">or</span>
    <span class="h-px flex-1 bg-[#E2E8F0]" aria-hidden="true"></span>
  </div>

  <button
    type="button"
    class="flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border-[1.5px] border-brand bg-white text-[13px] font-bold text-brand transition-all hover:bg-brand-soft"
    on:click={onChooseMethod}
  >
    Choose Different Method
  </button>

  <p class="m-0 mt-5 w-full border-t border-[#F1F5F9] pt-3.5 text-center text-[11.5px] text-[#64748B]">
    Need help? Contact support at
    <a
      href="mailto:{LEGAL.contactEmail}"
      class="font-semibold text-[#0F172A] underline decoration-[#CBD5E1] underline-offset-2 hover:text-brand"
    >
      {LEGAL.contactEmail}
    </a>
  </p>
</div>
