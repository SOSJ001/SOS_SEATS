<script>
  // @ts-nocheck
  /** Short sign-in hero. The desktop panel stays full height and is not shown here. */
  import AuthBackLink from "$lib/components/auth/AuthBackLink.svelte";
  import RegionSelector from "$lib/components/auth/RegionSelector.svelte";

  export let country;
  export let open = false;
  /** Role choice has no dial code, so the country pill stays off. */
  export let showRegion = true;
</script>

<header class="relative h-[200px] text-white {open ? 'z-30' : 'z-10'}">
  <div class="absolute inset-0 overflow-hidden" aria-hidden="true">
    <img src="/hifi/auth/hero.jpg" alt="" class="h-full w-full object-cover" />
    <div
      class="absolute inset-0"
      style="background: linear-gradient(180deg, rgba(10,10,12,0.58) 0%, rgba(10,10,12,0.28) 45%, rgba(10,10,12,0.88) 100%)"
    ></div>
    <div class="absolute -right-8 top-6 h-28 w-28 rounded-full border border-brand/50"></div>
  </div>

  <div class="relative z-10 flex h-full flex-col justify-between px-4 pb-8 pt-4">
    <div class="flex items-center justify-between gap-3">
      <span class="rounded-full border border-white/15 bg-black/45 px-3 py-1.5 backdrop-blur-md">
        <AuthBackLink tone="light" />
      </span>
      {#if showRegion}
        <RegionSelector variant="pill" {country} {open} on:toggle on:close on:select />
      {/if}
    </div>

    <div class="px-1">
      <div class="flex items-center gap-2.5">
        <span class="h-8 w-2 shrink-0 rounded-[2px] bg-brand" aria-hidden="true"></span>
        <p class="m-0 font-logo text-[28px] font-black leading-none tracking-[2px]">
          <span class="text-brand">SOS</span><span class="text-white"> SEATS</span>
        </p>
      </div>
      <p class="m-0 mt-2 text-sm text-white/85">Event ticketing for {country.name}</p>
    </div>
  </div>
</header>
