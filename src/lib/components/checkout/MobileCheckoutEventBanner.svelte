<script>
  // @ts-nocheck
  /** Short event poster above the mobile checkout gate. */
  import ArrowLeft from "lucide-svelte/icons/arrow-left";
  import EventCover from "$lib/components/event/EventCover.svelte";

  /** @type {string | null} */
  export let image = null;
  export let eventHref = "/";
</script>

<header class="relative h-[205px] overflow-hidden bg-[#0f172a] text-white">
  {#if image}
    <img src={image} alt="" class="absolute inset-0 size-full object-cover object-top" />
  {:else}
    <EventCover src={null} fill empty="backdrop" loading="eager" alt="" />
  {/if}
  <div
    class="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.35)_0%,transparent_42%)]"
    aria-hidden="true"
  ></div>

  <div class="relative z-10 px-4 pt-4">
    <a
      href={eventHref}
      class="group inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 text-[12.5px] font-semibold text-white no-underline backdrop-blur-md"
    >
      <ArrowLeft size={14} class="transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
      Event
    </a>
  </div>
</header>
