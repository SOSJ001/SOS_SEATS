<script>
  // @ts-nocheck
  /**
   * Checkout gate: guest, create account, and sign in are visible together.
   * Claim still requires an account.
   */
  import Lock from "lucide-svelte/icons/lock";
  import LogIn from "lucide-svelte/icons/log-in";
  import UserPlus from "lucide-svelte/icons/user-plus";
  import UserRound from "lucide-svelte/icons/user-round";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import ChevronRight from "lucide-svelte/icons/chevron-right";
  import CheckoutChoiceOption from "./CheckoutChoiceOption.svelte";

  /** @type {"checkout" | "claim"} */
  export let intent = "checkout";
  export let createHref = "";
  export let signInHref = "";
  export let guestHref = "";

  $: claim = intent === "claim";
</script>

<div class="mx-auto flex w-full max-w-[460px] min-w-0 flex-col gap-4 font-public sm:gap-5">
  {#if claim}
    <div
      class="gate-card rounded-[20px] border border-paper-border bg-paper p-4 shadow-public-card sm:rounded-[26px] sm:p-7"
    >
      <div class="flex flex-col items-center gap-2 text-center">
        <span class="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand-soft px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-brand">
          <Lock size={12} aria-hidden="true" />
          Claim gate
        </span>
        <h2 class="m-0 font-display text-[20px] font-extrabold leading-[1.18] text-slate-public sm:text-[24px]">
          Continue claim with an account
        </h2>
        <p class="m-0 max-w-[335px] text-[13px] leading-[1.5] text-ink-body">
          An account is required to claim this ticket. Your claimed tickets and entry QR stay accessible in
          <span class="font-bold text-[#334155]">My Tickets</span>.
        </p>
      </div>

      <div class="mt-4 flex flex-col gap-3">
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

      <div class="mt-3.5 rounded-xl border border-[#ECE9E2] bg-[#F6F4EF] px-3.5 py-2.5 sm:mt-4">
        <p class="m-0 text-[12.5px] leading-[1.45] text-ink-body">
          Nothing claimed yet. Your ticket is issued after you confirm.
        </p>
      </div>
    </div>

    <p class="gate-note m-0 text-center text-[11.5px] leading-[1.45] text-ink-body">
      <span class="font-bold text-slate-public">What happens next?</span>
      After creating an account or signing in, return to confirm your claim.
    </p>
  {:else}
    <div
      class="gate-card mx-auto w-full max-w-[460px] space-y-5 rounded-[26px] border border-paper-border bg-paper p-5 shadow-public-card sm:p-7"
    >
      <div class="flex flex-col items-center gap-2 text-center">
        <span class="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand-soft px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-brand">
          <Lock size={12} aria-hidden="true" />
          Secure checkout
        </span>
        <h2 class="m-0 font-display text-[22px] font-extrabold leading-tight tracking-tight text-slate-public sm:text-[26px]">
          How would you like to continue?
        </h2>
        <p class="m-0 text-[12.5px] text-ink-body">
          Pick an option below to finish reserving your tickets.
        </p>
      </div>

      <a
        href={guestHref}
        class="group block w-full space-y-3 rounded-2xl border border-brand/20 bg-brand-soft p-3.5 text-left no-underline transition-all hover:border-brand sm:p-4"
      >
        <div class="flex items-start gap-3">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-public-cta">
            <UserRound size={18} aria-hidden="true" />
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <p class="m-0 font-display text-[15px] font-extrabold leading-5 text-slate-public">Continue as a guest</p>
              <span class="rounded-full border border-brand/20 bg-paper px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                Fastest
              </span>
            </div>
            <p class="m-0 mt-1 text-[12.5px] leading-4 text-ink-body">
              No account needed. Pay and get your QR ticket.
            </p>
          </div>
        </div>
        <span class="flex h-[46px] w-full items-center justify-center gap-1.5 rounded-[13px] bg-brand font-display text-[13.5px] font-extrabold text-white shadow-public-cta transition-transform group-hover:brightness-95 group-active:scale-[0.99]">
          Continue as guest
          <ArrowRight size={16} class="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </a>

      <div class="flex items-center gap-3">
        <span class="h-px flex-1 bg-paper-border" aria-hidden="true"></span>
        <span class="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink-muted">or use an account</span>
        <span class="h-px flex-1 bg-paper-border" aria-hidden="true"></span>
      </div>

      <div class="space-y-2.5">
        <a
          href={createHref}
          class="group flex items-center gap-3.5 rounded-2xl border border-paper-border bg-paper-cream p-3.5 no-underline transition-all hover:border-brand/30 hover:bg-paper"
        >
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-paper-border bg-paper text-brand">
            <UserPlus size={18} aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-center gap-2">
              <span class="font-display text-[14px] font-extrabold leading-5 text-slate-public">Create account</span>
              <span class="rounded-full bg-accent-green-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-green">
                Recommended
              </span>
            </span>
            <span class="mt-0.5 block text-[12.5px] leading-4 text-ink-body">
              Save tickets to My Tickets for easy access.
            </span>
          </span>
          <ChevronRight size={18} class="shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </a>

        <a
          href={signInHref}
          class="group flex items-center gap-3.5 rounded-2xl border border-paper-border bg-paper-cream p-3.5 no-underline transition-all hover:border-brand/30 hover:bg-paper"
        >
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-public text-white">
            <LogIn size={18} aria-hidden="true" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-center gap-2">
              <span class="font-display text-[14px] font-extrabold leading-5 text-slate-public">Sign in</span>
              <span class="rounded-full bg-paper px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-body">
                Saved
              </span>
            </span>
            <span class="mt-0.5 block text-[12.5px] leading-4 text-ink-body">
              Already have an account? Use your saved details.
            </span>
          </span>
          <ChevronRight size={18} class="shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </a>
      </div>

      <div class="rounded-xl border border-paper-border bg-paper-cream px-3.5 py-2.5 text-center">
        <p class="m-0 text-[11px] text-ink-body">
          Payment hasn't started yet. Your ticket reservation is safe.
        </p>
      </div>
    </div>
  {/if}
</div>

<style>
  .gate-card,
  .gate-note {
    animation: fadeUp 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .gate-card {
    animation-delay: 160ms;
  }

  .gate-note {
    animation-delay: 240ms;
  }

  @keyframes fadeUp {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .gate-card,
    .gate-note {
      animation: none;
    }
  }
</style>
