<script>
  // @ts-nocheck
  /**
   * Marketplace event detail hero. Dark backdrop, cropped flyer, event info,
   * and a slot for the purchase card.
   */
  import Calendar from "lucide-svelte/icons/calendar";
  import MapPin from "lucide-svelte/icons/map-pin";
  import EventCoverEmpty from "$lib/components/event/EventCoverEmpty.svelte";

  export let title = "";
  export let category = "";
  export let dateTime = "";
  export let venue = "";
  /** @type {string | null} */
  export let image = null;

  let imageFailed = false;
  $: image, (imageFailed = false);
  $: eyebrow = [category, venue].filter(Boolean).join(" · ");
</script>

<section class="relative w-full overflow-hidden bg-slate-public">
  <div
    class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,90,31,0.22),transparent_55%)]"
    aria-hidden="true"
  ></div>

  <div
    class="relative z-10 mx-auto flex max-w-[1160px] flex-col gap-6 px-4 py-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8 lg:px-8 lg:py-10 xl:gap-10"
  >
    <div class="lg:col-span-4">
      <div
        class="relative mx-auto aspect-[4/5] w-full max-w-[240px] overflow-hidden rounded-2xl border border-white/15 bg-slate-public shadow-public-card lg:max-w-none lg:rounded-3xl"
      >
        {#if image && !imageFailed}
          <img
            src={image}
            alt=""
            class="h-full w-full object-cover object-center"
            on:error={() => (imageFailed = true)}
          />
        {:else}
          <EventCoverEmpty tone="dark" />
        {/if}
      </div>
    </div>

    <div class="flex flex-col items-center gap-4 text-center lg:col-span-4 lg:items-start lg:text-left">
      {#if eyebrow}
        <p class="m-0 text-xs font-bold uppercase tracking-wider text-brand">{eyebrow}</p>
      {/if}
      <h1 class="m-0 font-display text-3xl font-extrabold leading-tight tracking-tight text-white lg:text-4xl">
        {title}
      </h1>
      {#if dateTime || venue}
        <div class="flex w-full flex-col gap-3">
          {#if dateTime}
            <div class="flex items-center gap-3 text-left">
              <div
                class="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-brand"
                aria-hidden="true"
              >
                <Calendar size={18} />
              </div>
              <div class="min-w-0 flex-1">
                <p class="m-0 text-xs font-bold uppercase tracking-wider text-white/70">Date and Time</p>
                <p class="m-0 text-sm font-bold text-white">{dateTime}</p>
              </div>
            </div>
          {/if}
          {#if venue}
            <div class="flex items-center gap-3 text-left">
              <div
                class="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-brand"
                aria-hidden="true"
              >
                <MapPin size={18} />
              </div>
              <div class="min-w-0 flex-1">
                <p class="m-0 text-xs font-bold uppercase tracking-wider text-white/70">Venue</p>
                <p class="m-0 text-sm font-bold text-white">{venue}</p>
              </div>
            </div>
          {/if}
        </div>
      {/if}
    </div>

    <div class="w-full lg:col-span-4">
      <slot />
    </div>
  </div>
</section>
