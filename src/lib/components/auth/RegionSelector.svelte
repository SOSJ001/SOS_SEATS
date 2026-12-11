<script>
  // @ts-nocheck
  /** Country menu. The page keeps a single open menu across every copy. */
  import { createEventDispatcher } from "svelte";
  import { fade, fly } from "svelte/transition";
  import ChevronDown from "lucide-svelte/icons/chevron-down";
  import { AUTH_COUNTRIES, flagGradient } from "$lib/auth/countries";

  /** Selected country from `AUTH_COUNTRIES`. */
  export let country;
  /** Defaults to every auth country. Staff passes a shorter list. */
  export let countries = AUTH_COUNTRIES;
  export let open = false;
  /** `"bar"` header, `"pill"` on the photo, `"chip"` in a form, `"field"` flush in the phone input. */
  export let variant = "bar";

  const dispatch = createEventDispatcher();
  let root;

  function toggle(event) {
    event.stopPropagation();
    dispatch("toggle");
  }

  function choose(next, event) {
    event.stopPropagation();
    dispatch("select", next);
  }

  function onWindowClick(event) {
    if (!open || !root || root.contains(event.target)) return;
    dispatch("close");
  }

  function onKey(event) {
    if (open && event.key === "Escape") dispatch("close");
  }

  $: buttonClass =
    variant === "pill"
      ? "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur-md"
      : variant === "field"
        ? "flex h-full shrink-0 items-center gap-1.5 border-r border-paper-border bg-paper-cream px-2.5 text-[13px] font-bold text-ink"
        : variant === "chip"
          ? "flex shrink-0 items-center gap-1.5 rounded-lg border border-paper-border bg-paper-cream px-2 py-1 text-sm font-extrabold text-ink"
          : "inline-flex items-center gap-2 rounded-full border border-paper-border bg-white px-3 py-1.5 text-sm font-semibold text-ink";
</script>

<svelte:window on:click={onWindowClick} on:keydown={onKey} />

<div class="relative {variant === 'field' ? 'h-full' : ''}" bind:this={root}>
  <button
    type="button"
    class={buttonClass}
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-label="Country {country.name}, {country.dial}"
    on:click={toggle}
  >
    <span
      class="inline-block h-[13px] w-[18px] overflow-hidden rounded-[2.5px] border border-black/10"
      style="background: {flagGradient(country)}"
      aria-hidden="true"
    ></span>
    {#if variant === "bar"}
      <span>{country.name}</span>
    {:else if variant === "pill"}
      <span>{country.code}</span>
    {:else}
      <span>{country.dial}</span>
    {/if}
    <ChevronDown
      size={variant === "pill" || variant === "field" ? 14 : 16}
      class="shrink-0 {variant === 'pill' ? 'text-white/80' : 'text-ink-muted'}"
      aria-hidden="true"
    />
  </button>

  {#if open}
    <ul
      class="absolute z-40 mt-1 max-h-72 w-56 overflow-y-auto rounded-xl border border-paper-border bg-white py-1 text-left shadow-public-card {variant === 'bar' || variant === 'pill' ? 'right-0' : 'left-0'}"
      role="listbox"
      in:fly={{ y: -6, duration: 150 }}
      out:fade={{ duration: 120 }}
    >
      {#each countries as item (item.code)}
        <li>
          <button
            type="button"
            class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-ink hover:bg-paper-cream {item.code === country.code ? 'bg-brand-soft' : ''}"
            role="option"
            aria-selected={item.code === country.code}
            on:click={(event) => choose(item, event)}
          >
            <span
              class="inline-block h-[13px] w-[18px] shrink-0 overflow-hidden rounded-[2.5px] border border-black/10"
              style="background: {flagGradient(item)}"
              aria-hidden="true"
            ></span>
            <span class="min-w-0 flex-1 truncate">{item.name}</span>
            <span class="shrink-0 text-xs font-semibold text-ink-secondary">{item.dial}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>
