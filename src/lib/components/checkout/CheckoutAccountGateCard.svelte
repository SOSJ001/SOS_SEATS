<script>
  // @ts-nocheck
  /**
   * Account choice for checkout or claim. Links stay on the page so `next` is unchanged.
   */
  import Lock from "lucide-svelte/icons/lock";
  import LogIn from "lucide-svelte/icons/log-in";
  import UserPlus from "lucide-svelte/icons/user-plus";
  import CheckoutChoiceOption from "./CheckoutChoiceOption.svelte";

  /** @type {"checkout" | "claim"} */
  export let intent = "checkout";
  export let createHref = "";
  export let signInHref = "";

  $: claim = intent === "claim";
</script>

<div class="flex w-full min-w-0 flex-col gap-5">
  <div class="flex w-full min-w-0 flex-col items-center gap-2 text-center">
    <span class="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-brand">
      <Lock size={12} aria-hidden="true" />
      {claim ? "Claim gate" : "Checkout gate"}
    </span>
    <h1 class="m-0 w-full max-w-[360px] font-display text-[25px] font-extrabold leading-[1.18] tracking-[-0.025em] text-[#0F172A]">
      Continue {claim ? "claim" : "checkout"} with an account
    </h1>
    <p class="m-0 w-full max-w-[335px] text-[13px] leading-[1.5] text-[#64748B]">
      {#if claim}
        An account is required to claim this ticket. Your claimed tickets and entry QR stay accessible in
      {:else}
        An account is required to continue checkout. Your purchased tickets and entry QR stay accessible in
      {/if}
      <span class="font-bold text-[#334155]">My Tickets</span>.
    </p>
  </div>

  <div class="flex flex-col gap-3">
    <CheckoutChoiceOption
      href={createHref}
      icon={UserPlus}
      title="Create account"
      badge="Fastest"
      audience="New to SOS SEATS"
      guidance="Use a username, email or phone, and password."
      primary
    />
    <CheckoutChoiceOption
      href={signInHref}
      icon={LogIn}
      title="Sign in"
      audience="Already have an account"
      guidance="Use your email, phone, or username."
    />
  </div>

  <div class="flex w-full min-w-0 items-center gap-3 rounded-[14px] border border-[#ECE9E2] bg-[#FAF9F6] px-4 py-3">
    <span class="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
      <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60"></span>
      <span class="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand"></span>
    </span>
    <p class="m-0 min-w-0 flex-1 text-left">
      <span class="block text-[13px] font-bold leading-4 text-[#1E293B]">
        {claim ? "Nothing claimed yet" : "Payment hasn't started"}
      </span>
      <span class="mt-0.5 block text-[12.5px] leading-[1.4] text-[#64748B]">
        {#if claim}
          Your ticket is issued after you confirm.
        {:else}
          No payment code generated yet. Your ticket reservation is safe.
        {/if}
      </span>
    </p>
  </div>

  <div class="flex min-w-0 items-start gap-2.5 border-t border-[#F1F5F9] pt-4">
    <span
      class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand"
      aria-hidden="true"
    >?</span>
    <p class="m-0 min-w-0 flex-1 text-left text-[11.5px] leading-[1.45] text-[#64748B]">
      <span class="font-bold text-[#334155]">What happens next?</span>
      {#if claim}
        After creating an account or signing in, return to confirm your claim.
      {:else}
        After creating an account or signing in, you'll return straight to checkout to generate your payment code.
      {/if}
    </p>
  </div>
</div>
