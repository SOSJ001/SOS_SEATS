<script>
  import { page } from "$app/stores";

  /** The account gate is a full-screen auth step, not the event-detail chrome. */
  $: bare = $page.url.pathname.endsWith("/account");
</script>

{#if bare}
  <slot />
{:else}
  <!-- Public event detail shell. HI-FI daylight under public chrome (5.1) -->
  <div class="event-detail-shell">
    <slot />
  </div>
{/if}

<style>
  .event-detail-shell {
    height: 100%;
    min-height: 100%;
    background: linear-gradient(180deg, #ffffff 0%, #faf8f5 100%);
    color: #12041c;
  }
</style>
