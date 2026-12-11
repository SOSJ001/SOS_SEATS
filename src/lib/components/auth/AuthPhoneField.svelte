<script>
  // @ts-nocheck
  import Phone from "lucide-svelte/icons/phone";
  import { DEFAULT_COUNTRY } from "$lib/auth/countries";
  import RegionSelector from "$lib/components/auth/RegionSelector.svelte";

  export let id;
  export let label = "Phone number";
  export let country = DEFAULT_COUNTRY;
  export let open = false;
  export let value = "";
  export let placeholder = "77 483 920";
  export let required = true;
  export let showLeadingIcon = false;
  /** `"default"` | `"mobile"` — mobile matches Figma phone auth (52px / +232 chip). */
  export let variant = "default";

  $: isMobile = variant === "mobile";

  function onInput(e) {
    // Keep digits and spaces for display; server normalizes.
    value = e.currentTarget.value;
  }
</script>

<div class="flex w-full flex-col {isMobile ? 'gap-2' : 'gap-[var(--auth-field-gap)]'}">
  <label
    for={id}
    class={isMobile
      ? "text-[11px] font-bold uppercase text-ink-secondary"
      : "text-sm font-semibold text-ink"}>{label}</label
  >
  <div
    class="flex items-center border border-paper-border bg-white {isMobile
      ? 'h-[52px] gap-3 rounded-xl px-4'
      : 'h-[var(--auth-input-h)] gap-2 rounded-[var(--auth-input-radius)] px-3.5'}"
  >
    {#if showLeadingIcon && !isMobile}
      <Phone
        class="shrink-0 text-ink-muted"
        size={16}
        strokeWidth={1.75}
        aria-hidden="true"
      />
    {/if}

    <RegionSelector variant="chip" {country} {open} on:toggle on:close on:select />

    <input
      {id}
      {required}
      {placeholder}
      type="tel"
      inputmode="numeric"
      autocomplete="tel-national"
      {value}
      on:input={onInput}
      class="min-w-0 flex-1 border-0 bg-transparent p-0 focus:outline-none focus:ring-0 {isMobile
        ? 'text-[15px] text-ink placeholder:text-ink-secondary'
        : 'text-sm text-ink placeholder:text-[#999]'}"
      aria-describedby="{id}-prefix"
    />
    <span id="{id}-prefix" class="sr-only">Country code {country.dial}</span>
  </div>
</div>
