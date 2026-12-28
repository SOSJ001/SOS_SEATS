<script>
  // @ts-nocheck
  /** Lookup cooldown notice. Counts down when the retrieve route sends a wait time. */
  import { onDestroy } from "svelte";
  import Clock from "lucide-svelte/icons/clock";

  /** @type {number | null} */
  export let retryAfterSeconds = null;

  let remaining = null;
  let timer;

  $: syncRemaining(retryAfterSeconds);

  function syncRemaining(seconds) {
    clearTimer();
    if (typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0) {
      remaining = Math.ceil(seconds);
      timer = setInterval(() => {
        if (remaining == null) return;
        remaining = Math.max(0, remaining - 1);
        if (remaining === 0) clearTimer();
      }, 1000);
      return;
    }
    remaining = null;
  }

  function clearTimer() {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
    }
  }

  function waitLabel(seconds) {
    if (seconds == null) return "a few minutes";
    if (seconds <= 0) return "now";
    if (seconds < 60) return "less than a minute";
    const minutes = Math.ceil(seconds / 60);
    return minutes === 1 ? "about 1 minute" : `about ${minutes} minutes`;
  }

  onDestroy(clearTimer);

  $: canRetry = remaining === 0;
  $: waitText = waitLabel(remaining);
</script>

<div
  class="rounded-xl border border-[#E6E2D8] bg-[#F4F2EC] px-3.5 py-3"
  role="alert"
>
  <div class="flex items-start gap-2.5">
    <span
      class="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#EFECE6] bg-white text-brand shadow-[0_2px_8px_rgba(15,23,42,0.08)]"
      aria-hidden="true"
    >
      <Clock size={14} />
    </span>
    <div class="min-w-0">
      <p class="m-0 font-display text-[13px] font-bold text-[#0F172A]">
        Lookup limit reached
      </p>
      <p class="m-0 mt-1 text-[13px] leading-5 text-ink-secondary">
        {#if canRetry}
          You can try the ticket lookup again now.
        {:else}
          You have reached the lookup attempt limit. Wait a short while before trying again.
        {/if}
      </p>
      <p class="m-0 mt-1.5 text-[12px] font-semibold text-ink">
        {#if canRetry}
          The wait is over.
        {:else if remaining == null}
          You can try again in a few minutes.
        {:else}
          You can try again in {waitText}.
        {/if}
      </p>
    </div>
  </div>
</div>
