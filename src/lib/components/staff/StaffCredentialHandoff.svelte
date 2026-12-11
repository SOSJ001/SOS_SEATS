<script>
  // @ts-nocheck
  import { createEventDispatcher } from "svelte";
  import Check from "lucide-svelte/icons/check";
  import Copy from "lucide-svelte/icons/copy";
  import { showToast } from "$lib/store";
  import { staffShareText } from "./staffFormat.js";

  export let contact = "";
  export let password = "";
  export let label = "";

  const dispatch = createEventDispatcher();

  async function copy() {
    const text = staffShareText({ contact, label, events: [] }, password);
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", "Copied", "Login details are ready to paste into WhatsApp.");
    } catch {
      showToast("error", "Copy failed", "Could not copy the login details.");
    }
  }
</script>

<div class="flex w-full flex-col gap-3 rounded-2xl border border-emerald-600/30 bg-emerald-50 p-4">
  <div class="flex items-start gap-2">
    <span
      class="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"
      aria-hidden="true"
    >
      <Check size={14} strokeWidth={3} />
    </span>
    <div class="min-w-0">
      <p class="m-0 text-sm font-extrabold text-ink">Share these login details</p>
      <p class="m-0 mt-0.5 text-xs text-ink-secondary">SOS SEATS does not send them by SMS or email.</p>
    </div>
  </div>
  <dl class="m-0 grid gap-1 text-sm">
    <div class="flex items-baseline justify-between gap-3">
      <dt class="text-ink-secondary">Login</dt>
      <dd class="m-0 truncate font-mono text-ink">{contact}</dd>
    </div>
    <div class="flex items-baseline justify-between gap-3">
      <dt class="text-ink-secondary">Password</dt>
      <dd class="m-0 font-mono text-ink">{password}</dd>
    </div>
  </dl>
  <div class="flex flex-col gap-2 sm:flex-row">
    <button
      type="button"
      class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white hover:brightness-105"
      on:click={copy}
    >
      <Copy size={14} aria-hidden="true" />
      Copy for WhatsApp
    </button>
    <button
      type="button"
      class="inline-flex flex-1 items-center justify-center rounded-xl border border-paper-border bg-white px-3 py-2.5 text-sm font-bold text-ink hover:bg-paper-cream"
      on:click={() => dispatch("again")}
    >
      + Create another
    </button>
  </div>
</div>
