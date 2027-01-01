<script>
  // @ts-nocheck
  /**
   * Pause, resume, and stop sales on the event hub hero.
   * layout "inline" sits in the desktop action row.
   * layout "stretch" fills a two-column mobile row.
   */
  import Pause from "lucide-svelte/icons/pause";
  import Ban from "lucide-svelte/icons/ban";
  import Play from "lucide-svelte/icons/play";

  export let salesState = "open";
  export let busy = false;
  export let ended = false;
  /** @type {"inline" | "stretch"} */
  export let layout = "inline";
  /** @type {(next: string) => void} */
  export let onChange = () => {};

  $: paused = String(salesState || "open").toLowerCase() === "paused";
  $: stretch = layout === "stretch";
  $: locked = busy || ended;

  function change(next) {
    if (locked) return;
    onChange(next);
  }
  $: base =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border text-[12.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
  $: size = stretch ? "h-11 w-full px-3" : "h-10 px-3.5";
</script>

<div
  class={stretch ? "grid w-full grid-cols-2 gap-2" : "flex flex-wrap items-center gap-2"}
  role="group"
  aria-label="Sales controls"
>
  {#if paused}
    <button
      type="button"
      class="{base} {size} border-emerald-200 bg-accent-green-soft text-emerald-800 hover:bg-emerald-100"
      disabled={locked}
      on:click={() => change("open")}
    >
      <Play class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Resume sales
    </button>
  {:else}
    <button
      type="button"
      class="{base} {size} border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
      disabled={locked}
      on:click={() => change("paused")}
    >
      <Pause class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Pause sales
    </button>
  {/if}
  <button
    type="button"
    class="{base} {size} border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
    disabled={locked}
    on:click={() => change("closed")}
  >
    <Ban class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    Stop sales
  </button>
</div>
