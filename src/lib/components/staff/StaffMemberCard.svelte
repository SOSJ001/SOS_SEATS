<script>
  // @ts-nocheck
  import { createEventDispatcher } from "svelte";
  import Copy from "lucide-svelte/icons/copy";
  import Eye from "lucide-svelte/icons/eye";
  import EyeOff from "lucide-svelte/icons/eye-off";
  import Mail from "lucide-svelte/icons/mail";
  import Phone from "lucide-svelte/icons/phone";
  import { showToast } from "$lib/store";
  import { formatAddedDate, maskRosterLogin, staffShareText } from "./staffFormat.js";

  /** @type {{ id: string, type: string, contact: string, label: string | null, createdAt: string, events: { id: string, name: string }[] }} */
  export let staff;

  const dispatch = createEventDispatcher();
  const actionClass =
    "inline-flex items-center justify-center gap-1.5 rounded-xl border border-paper-border bg-white px-3 py-2 text-xs font-extrabold hover:bg-white";

  let revealed = false;
  let confirming = false;
  let revoking = false;

  $: masked = maskRosterLogin(staff);
  $: added = formatAddedDate(staff.createdAt);
  $: visibleEvents = staff.events.slice(0, 3);
  $: extra = Math.max(staff.events.length - 3, 0);

  async function copy() {
    try {
      await navigator.clipboard.writeText(staffShareText(staff));
      showToast("success", "Copied", "Scanner login instructions are on the clipboard.");
    } catch {
      showToast("error", "Copy failed", "Could not copy the login instructions.");
    }
  }

  async function revoke() {
    revoking = true;
    try {
      const res = await fetch(`/api/staff/${staff.id}/revoke`, { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.success) {
        showToast("error", "Could not revoke", body.error || "Try again.");
        confirming = false;
        return;
      }
      showToast("success", "Access revoked", "This scanner can no longer sign in.");
      dispatch("revoked", staff);
    } catch {
      showToast("error", "Could not revoke", "Check your connection and try again.");
      confirming = false;
    } finally {
      revoking = false;
    }
  }
</script>

<article class="flex w-full flex-col gap-3 rounded-2xl bg-paper-cream p-4 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
  <div class="flex min-w-0 items-start gap-3">
    <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand" aria-hidden="true">
      {#if staff.type === "email"}
        <Mail size={18} />
      {:else}
        <Phone size={18} />
      {/if}
    </span>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <p class="m-0 min-w-0 flex-1 truncate font-mono text-sm font-semibold tabular-nums text-ink lg:flex-none">
          {revealed ? staff.contact : masked}
        </p>
        <button
          type="button"
          class="flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-white"
          aria-label={revealed ? "Hide login" : "Show login"}
          on:click={() => (revealed = !revealed)}
        >
          {#if revealed}
            <EyeOff size={16} aria-hidden="true" />
          {:else}
            <Eye size={16} aria-hidden="true" />
          {/if}
        </button>
      </div>
      {#if staff.label}
        <p class="m-0 mt-0.5 truncate text-xs text-ink-secondary">{staff.label}</p>
      {/if}
      {#if added}
        <p class="m-0 mt-0.5 text-xs text-ink-muted">Added {added}</p>
      {/if}
      {#if staff.events.length > 0}
        <ul class="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0">
          {#each visibleEvents as event (event.id)}
            <li class="max-w-full truncate rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-extrabold text-brand">
              {event.name}
            </li>
          {/each}
          {#if extra > 0}
            <li>
              <button
                type="button"
                class="rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-ink-secondary hover:bg-paper-border"
                on:click={() => dispatch("edit", staff)}
              >
                +{extra} more
              </button>
            </li>
          {/if}
        </ul>
      {:else}
        <p class="m-0 mt-2 text-xs text-ink-muted">No events assigned</p>
      {/if}
    </div>
  </div>

  <div class="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t border-dashed border-paper-border pt-3 lg:justify-end lg:border-0 lg:pt-0">
    {#if confirming}
      <p class="m-0 text-sm font-semibold text-ink">Revoke?</p>
      <button
        type="button"
        class="rounded-xl bg-red-600 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-60"
        disabled={revoking}
        on:click={revoke}
      >
        {revoking ? "Revoking..." : "Yes"}
      </button>
      <button
        type="button"
        class="rounded-xl border border-paper-border bg-white px-3 py-2 text-xs font-extrabold text-ink"
        disabled={revoking}
        on:click={() => (confirming = false)}
      >
        No
      </button>
    {:else}
      <button type="button" class="{actionClass} text-ink" on:click={copy}>
        <Copy size={14} aria-hidden="true" />
        Copy
      </button>
      <button type="button" class="{actionClass} text-brand" on:click={() => dispatch("edit", staff)}>Edit</button>
      <button type="button" class="{actionClass} text-ink" on:click={() => (confirming = true)}>Revoke</button>
    {/if}
  </div>
</article>
