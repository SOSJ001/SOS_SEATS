<script>
  // @ts-nocheck
  /** Active payment code. The page owns the countdown seconds and cancel. */
  import { onDestroy } from "svelte";
  import Check from "lucide-svelte/icons/check";
  import Copy from "lucide-svelte/icons/copy";
  import Loader2 from "lucide-svelte/icons/loader-2";
  import Phone from "lucide-svelte/icons/phone";
  import { showToast } from "$lib/store";

  export let ussdCode = "";
  export let transactionRef = "";
  export let carrier = "Orange Money";
  /** Seconds left before the payment code expires. */
  export let timeRemaining = 0;
  export let canceling = false;
  /** @type {() => void} */
  export let onCancel = () => {};

  let copied = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let copiedTimer = null;

  $: timeLabel = formatTime(timeRemaining);
  $: dialHref = dialLink(ussdCode);

  function formatTime(seconds) {
    const safe = Math.max(0, Math.floor(Number(seconds) || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function dialLink(code) {
    const trimmed = String(code || "").trim();
    if (!trimmed) return "";
    return `tel:${trimmed.replace(/#/g, "%23")}`;
  }

  function clearCopiedTimer() {
    if (copiedTimer) {
      clearTimeout(copiedTimer);
      copiedTimer = null;
    }
  }

  async function copyUssd() {
    if (!ussdCode) return;
    try {
      await navigator.clipboard.writeText(ussdCode);
      copied = true;
      clearCopiedTimer();
      copiedTimer = setTimeout(() => {
        copied = false;
        copiedTimer = null;
      }, 1800);
      showToast("success", "Copied!", "USSD code copied to clipboard");
    } catch {
      copied = false;
      showToast("error", "Copy failed", "Could not copy the USSD code.");
    }
  }

  onDestroy(clearCopiedTimer);
</script>

<div class="flex w-full min-w-0 flex-col items-center">
  <div class="relative flex h-12 w-12 items-center justify-center" aria-hidden="true">
    <span class="absolute inset-0 animate-ping rounded-full border-2 border-brand/45"></span>
    <span class="relative flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-brand bg-brand-soft text-brand">
      <Loader2 size={22} class="animate-spin" />
    </span>
  </div>

  <h2 class="m-0 mt-3.5 text-center font-display text-[22px] font-extrabold tracking-tight text-[#0F172A]">
    Processing Payment...
  </h2>
  <p class="m-0 mt-1 text-center text-[12.5px] text-[#64748B]">
    Complete the USSD prompt on your phone to issue your ticket
  </p>

  <div class="mt-5 w-full rounded-[16px] border-[1.5px] border-brand bg-brand-soft p-4">
    <p class="m-0 text-center text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
      Your personal payment code
    </p>
    <div class="mt-2.5 flex flex-wrap items-center justify-center gap-2">
      <p class="m-0 max-w-full break-all text-center font-mono text-[21px] font-extrabold tracking-tight text-brand select-all">
        {ussdCode}
      </p>
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-[10px] border border-brand/30 bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1E293B] shadow-sm transition-all hover:border-brand hover:bg-brand hover:text-white"
        on:click={copyUssd}
      >
        {#if copied}
          <Check size={14} />
          Copied!
        {:else}
          <Copy size={14} />
          Copy
        {/if}
      </button>
      {#if dialHref}
        <a
          href={dialHref}
          class="inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-brand px-3 py-1.5 text-[12px] font-semibold text-white no-underline shadow-sm transition-all hover:brightness-95 lg:hidden"
        >
          <Phone size={14} />
          Dial
        </a>
      {/if}
    </div>
    <div class="mt-3 flex items-center justify-between border-t border-brand/30 pt-2.5 text-[12px]">
      <span class="font-medium text-[#64748B]">Time Remaining</span>
      <span class="font-mono font-bold tabular-nums text-brand" aria-live="polite">{timeLabel}</span>
    </div>
  </div>

  <div class="mt-4 w-full space-y-2 text-[12px]">
    <div class="flex items-center justify-between gap-3">
      <span class="shrink-0 text-[#64748B]">Transaction Ref</span>
      <span class="min-w-0 truncate font-mono font-semibold text-[#0F172A]">{transactionRef}</span>
    </div>
    <div class="flex items-center justify-between gap-3">
      <span class="text-[#64748B]">Mobile Carrier</span>
      <span class="font-semibold text-[#0F172A]">{carrier}</span>
    </div>
  </div>

  <div class="mt-4 w-full border-t border-[#F1F5F9] pt-4">
    <p class="m-0 mb-2.5 text-[12px] font-bold text-[#0F172A]">What to expect next</p>
    <ol class="m-0 flex list-none flex-col gap-2 p-0 text-[12px] text-[#475569]">
      <li class="flex items-start gap-2">
        <span class="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand text-[10.5px] font-bold text-white">1</span>
        <span>Dial the code <span class="font-mono font-semibold text-[#0F172A]">{ussdCode}</span> on your mobile phone.</span>
      </li>
      <li class="flex items-start gap-2">
        <span class="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand text-[10.5px] font-bold text-white">2</span>
        <span>Follow the prompts to confirm payment.</span>
      </li>
      <li class="flex items-start gap-2">
        <span class="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand text-[10.5px] font-bold text-white">3</span>
        <span>Enter your {carrier} PIN to authorize the transaction.</span>
      </li>
      <li class="flex items-start gap-2">
        <span class="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand text-[10.5px] font-bold text-white">4</span>
        <span>Wait for a confirmation SMS from {carrier}.</span>
      </li>
      <li class="flex items-start gap-2">
        <span class="mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-brand text-[10.5px] font-bold text-white">5</span>
        <span>Once confirmed, open <span class="font-bold text-[#0F172A]">My Tickets</span> and tap Show entry QR.</span>
      </li>
    </ol>
  </div>

  <button
    type="button"
    disabled={canceling}
    class="mt-5 flex h-[42px] w-full items-center justify-center rounded-[12px] border border-[#E2E8F0] bg-white text-[13px] font-semibold text-[#334155] transition-all hover:border-[#CBD5E1] hover:bg-[#FAF9F6] disabled:cursor-not-allowed disabled:opacity-50"
    on:click={onCancel}
  >
    {canceling ? "Canceling…" : "Cancel payment"}
  </button>
</div>
