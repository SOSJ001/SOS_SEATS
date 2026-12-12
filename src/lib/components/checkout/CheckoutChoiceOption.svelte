<script>
  // @ts-nocheck
  /** Create-account or sign-in row on the checkout gate. */
  import ChevronRight from "lucide-svelte/icons/chevron-right";

  export let href = "";
  /** lucide-svelte icon component */
  export let icon = null;
  export let title = "";
  export let audience = "";
  export let guidance = "";
  export let primary = false;
  export let badge = "";
</script>

<a
  {href}
  class="group flex w-full min-w-0 items-center gap-3 rounded-[16px] p-4 no-underline transition-all active:scale-[0.995] {primary
    ? 'border-[1.5px] border-brand/75 bg-[#FFF9F6] shadow-[0_4px_14px_-4px_rgba(255,90,31,0.14)] hover:border-brand hover:bg-[#FFF7F3]'
    : 'border border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#FAF9F6]'}"
>
  <span
    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] {primary
      ? 'bg-brand text-white shadow-[0_4px_12px_-2px_rgba(255,90,31,0.4)] transition-transform group-hover:scale-[1.03]'
      : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] transition-colors group-hover:border-[#FFD8C7] group-hover:bg-brand-soft group-hover:text-brand'}"
    aria-hidden="true"
  >
    <svelte:component this={icon} size={20} />
  </span>

  <span class="flex min-w-0 flex-1 flex-col gap-0.5">
    <span class="flex flex-wrap items-center gap-2">
      <span class="text-[15px] font-extrabold leading-5 text-[#0F172A]">{title}</span>
      {#if badge}
        <span class="rounded-full bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
          {badge}
        </span>
      {/if}
    </span>
    <span class="text-[12.5px] font-bold leading-4 {primary ? 'text-brand' : 'text-[#334155]'}">{audience}</span>
    <span class="text-[12.5px] font-normal leading-[1.4] text-[#64748B]">{guidance}</span>
  </span>

  <span
    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 {primary
      ? 'border border-[#FFD8C7] bg-white text-brand'
      : 'bg-[#F8FAFC] text-[#64748B] transition-colors group-hover:bg-[#FFF7F3] group-hover:text-brand'}"
    aria-hidden="true"
  >
    <ChevronRight size={16} />
  </span>
</a>
