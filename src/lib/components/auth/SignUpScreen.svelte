<script>
  // @ts-nocheck
  /** Email and phone sign-up on one screen. The left hero is the existing desktop panel. */
  import { page } from "$app/stores";
  import { countryByCode, DEFAULT_COUNTRY } from "$lib/auth/countries";
  import { MOBILE_MEDIA, DESKTOP_MEDIA } from "$lib/auth/turnstile.js";
  import AuthHeroPanel from "$lib/components/auth/AuthHeroPanel.svelte";
  import AuthBackLink from "$lib/components/auth/AuthBackLink.svelte";
  import MobileHeroHeader from "$lib/components/auth/MobileHeroHeader.svelte";
  import RegionSelector from "$lib/components/auth/RegionSelector.svelte";
  import SignUpCard from "$lib/components/auth/SignUpCard.svelte";

  /** @type {"email" | "phone"} */
  export let method = "email";

  let country = countryByCode($page.url.searchParams.get("country")) || DEFAULT_COUNTRY;
  /** @type {"header" | "pill" | "dial" | null} */
  let openMenu = null;

  function toggle(name) {
    openMenu = openMenu === name ? null : name;
  }

  function selectCountry(event) {
    country = event.detail;
    openMenu = null;
  }
</script>

<div class="flex min-h-screen flex-col bg-paper-cream text-ink lg:hidden">
  <MobileHeroHeader
    {country}
    open={openMenu === "pill"}
    on:toggle={() => toggle("pill")}
    on:close={() => (openMenu = null)}
    on:select={selectCountry}
  />
  <div
    class="relative z-20 -mt-5 flex-1 rounded-t-[28px] bg-white px-6 pt-7 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] pb-[max(2rem,env(safe-area-inset-bottom))]"
  >
    <SignUpCard
      {method}
      {country}
      idPrefix="sign-up-mobile"
      media={MOBILE_MEDIA}
      dialOpen={openMenu === "dial"}
      on:toggle={() => toggle("dial")}
      on:close={() => (openMenu = null)}
      on:select={selectCountry}
    />
  </div>
</div>

<div class="hidden h-full min-h-0 text-ink lg:flex">
  <AuthHeroPanel />
  <div
    class="flex h-full min-h-0 w-full flex-col lg:w-1/2"
    style="background-color: #FAF9F6; background-image: radial-gradient(#E3E0D8 1.15px, transparent 1.15px); background-size: 20px 20px;"
  >
    <div class="relative z-20 flex shrink-0 items-center justify-between gap-4 px-10 pt-8">
      <AuthBackLink />
      <RegionSelector
        variant="bar"
        {country}
        open={openMenu === "header"}
        on:toggle={() => toggle("header")}
        on:close={() => (openMenu = null)}
        on:select={selectCountry}
      />
    </div>
    <div class="relative z-0 flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 pb-10 pt-16">
      <div
        class="my-auto w-full max-w-[436px] rounded-[24px] border border-paper-border bg-white px-8 py-9 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.08),0_4px_16px_-4px_rgba(15,23,42,0.03)]"
      >
        <SignUpCard
          {method}
          {country}
          idPrefix="sign-up-desktop"
          media={DESKTOP_MEDIA}
          dialOpen={openMenu === "dial"}
          on:toggle={() => toggle("dial")}
          on:close={() => (openMenu = null)}
          on:select={selectCountry}
        />
      </div>
    </div>
  </div>
</div>
