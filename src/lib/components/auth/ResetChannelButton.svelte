<script>
  // @ts-nocheck
  /** Password reset channel choice (email link or Telegram code). */
  import LoaderCircle from "lucide-svelte/icons/loader-circle";
  import ChevronRight from "lucide-svelte/icons/chevron-right";

  export let icon;
  export let title;
  export let description = "";
  export let disabled = false;
  export let loading = false;
</script>

<button
  type="button"
  {disabled}
  on:click
  class="group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-paper-border bg-white p-3.5 text-left transition-colors hover:border-brand/50 hover:bg-brand-soft/40 disabled:cursor-not-allowed disabled:opacity-60"
>
  <span
    class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
    aria-hidden="true"
  >
    {#if loading}
      <LoaderCircle class="size-5 animate-spin" />
    {:else}
      <svelte:component this={icon} class="size-5" />
    {/if}
  </span>
  <span class="flex min-w-0 flex-1 flex-col gap-0.5">
    <span class="text-sm font-extrabold text-ink">{title}</span>
    {#if description}
      <span class="text-xs leading-[1.4] text-ink-secondary">{description}</span>
    {/if}
  </span>
  <ChevronRight
    class="size-4 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5"
    aria-hidden="true"
  />
</button>
