<script>
  // @ts-nocheck
  import { createEventDispatcher } from "svelte";
  import X from "lucide-svelte/icons/x";
  import Eye from "lucide-svelte/icons/eye";
  import EyeOff from "lucide-svelte/icons/eye-off";
  import Copy from "lucide-svelte/icons/copy";
  import AppDialog from "$lib/components/authed/AppDialog.svelte";
  import EventMultiSelect from "./EventMultiSelect.svelte";
  import StaffNotice from "./StaffNotice.svelte";
  import { showToast } from "$lib/store";
  import { maskRosterLogin, staffShareText } from "./staffFormat.js";

  /** @type {{ id: string, type: string, contact: string, label: string | null, events: { id: string, name: string, date: string | null }[] } | null} */
  export let staff = null;
  /** @type {{ id: string, name: string, date: string | null }[]} */
  export let eligibleEvents = [];

  const dispatch = createEventDispatcher();

  let lastId = null;
  let selected = [];
  let label = "";
  let password = "";
  let showPassword = false;
  let passwordSet = "";
  let notice = "";
  let busy = false;
  let savingLabel = false;

  $: if ((staff?.id || null) !== lastId) {
    lastId = staff?.id || null;
    selected = (staff?.events || []).map((event) => event.id);
    label = staff?.label || "";
    password = "";
    showPassword = false;
    passwordSet = "";
    notice = "";
  }

  $: events = mergeEvents(eligibleEvents, staff?.events || []);
  $: passwordOk = password.length >= 8;

  function mergeEvents(eligible, assigned) {
    const map = new Map();
    for (const event of eligible) map.set(event.id, event);
    for (const event of assigned) {
      if (!map.has(event.id)) map.set(event.id, event);
    }
    return [...map.values()];
  }

  async function call(url, method, payload) {
    const res = await fetch(url, {
      method,
      headers: payload ? { "Content-Type": "application/json" } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok && !!body.success, body };
  }

  async function onEvents(event) {
    if (!staff || busy) return;
    const next = event.detail;
    const add = next.filter((id) => !selected.includes(id));
    const remove = selected.filter((id) => !next.includes(id));
    busy = true;
    notice = "";
    let current = selected;
    try {
      if (add.length) {
        const { ok, body } = await call(`/api/staff/${staff.id}/events`, "POST", { eventIds: add });
        if (!ok) {
          notice = body.error || "Could not assign those events.";
          return;
        }
        current = [...new Set([...current, ...add])];
      }
      for (const id of remove) {
        const { ok, body } = await call(`/api/staff/${staff.id}/events/${id}`, "DELETE");
        if (!ok) {
          notice = body.error || "Could not remove that event.";
          selected = current;
          dispatch("changed");
          return;
        }
        current = current.filter((item) => item !== id);
      }
      selected = current;
      dispatch("changed");
    } catch {
      notice = "Couldn't reach SOS SEATS. Check your connection and try again.";
    } finally {
      busy = false;
    }
  }

  async function saveLabel() {
    if (!staff || savingLabel) return;
    savingLabel = true;
    notice = "";
    try {
      const { ok, body } = await call(`/api/staff/${staff.id}/label`, "POST", { label });
      if (!ok) {
        notice = body.error || "Could not save the label.";
        return;
      }
      showToast("success", "Label saved", label.trim() ? "The gate label was updated." : "The gate label was cleared.");
      dispatch("changed");
    } catch {
      notice = "Couldn't reach SOS SEATS. Check your connection and try again.";
    } finally {
      savingLabel = false;
    }
  }

  function generatePassword() {
    password = `Gate${Math.floor(1000 + Math.random() * 9000)}`;
    showPassword = true;
    passwordSet = "";
  }

  async function savePassword() {
    if (!staff || busy) return;
    if (password.length < 8) {
      notice = "Password must be at least 8 characters.";
      return;
    }
    busy = true;
    notice = "";
    try {
      const { ok, body } = await call(`/api/staff/${staff.id}/password`, "POST", { password });
      if (!ok) {
        notice = body.error || "Could not set the password.";
        return;
      }
      passwordSet = password;
      showPassword = true;
      showToast("success", "Password updated", "Copy it now. It is not stored on the roster.");
    } catch {
      notice = "Couldn't reach SOS SEATS. Check your connection and try again.";
    } finally {
      busy = false;
    }
  }

  async function copyPassword() {
    if (!staff || !passwordSet) return;
    try {
      await navigator.clipboard.writeText(staffShareText(staff, passwordSet));
      showToast("success", "Copied", "The new login details are on the clipboard.");
    } catch {
      showToast("error", "Copy failed", "Could not copy the new password.");
    }
  }
</script>

<AppDialog open={!!staff} variant="sheet" dense labelledby="edit-staff-title" on:close={() => dispatch("close")}>
  <div class="flex items-start justify-between gap-3">
    <div class="min-w-0">
      <h2 id="edit-staff-title" class="m-0 text-lg font-extrabold text-ink">Edit staff</h2>
      {#if staff}
        <p class="m-0 mt-1 truncate font-mono text-sm text-ink-secondary">{maskRosterLogin(staff)}</p>
      {/if}
    </div>
    <button
      type="button"
      class="flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-paper-cream"
      aria-label="Close"
      on:click={() => dispatch("close")}
    >
      <X size={18} />
    </button>
  </div>

  {#if notice}
    <StaffNotice tone="error">{notice}</StaffNotice>
  {/if}

  {#if staff}
    <label class="flex flex-col gap-1.5">
      <span class="text-sm font-semibold text-ink">Gate / staff label</span>
      <span class="flex gap-2">
        <input
          type="text"
          bind:value={label}
          maxlength="80"
          placeholder="e.g. Main Gate - Musa"
          class="h-11 min-w-0 flex-1 rounded-xl border border-paper-border px-3 text-sm text-ink outline-none focus:border-brand"
        />
        <button
          type="button"
          class="shrink-0 rounded-xl bg-ink px-3 text-sm font-bold text-white disabled:opacity-60"
          disabled={savingLabel}
          on:click={saveLabel}
        >
          {savingLabel ? "Saving..." : "Save"}
        </button>
      </span>
    </label>

    <EventMultiSelect
      {events}
      {selected}
      {busy}
      idPrefix="edit-staff-event"
      on:change={onEvents}
    />

    <div class="flex flex-col gap-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm font-semibold text-ink">New password</span>
        <button type="button" class="text-xs font-bold text-brand hover:underline" on:click={generatePassword}>
          Generate
        </button>
      </div>
      <div class="flex h-11 items-center gap-2 rounded-xl border border-paper-border px-3">
        {#if showPassword}
          <input
            type="text"
            bind:value={password}
            autocomplete="new-password"
            placeholder="At least 8 characters"
            class="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none focus:ring-0"
          />
        {:else}
          <input
            type="password"
            bind:value={password}
            autocomplete="new-password"
            placeholder="At least 8 characters"
            class="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none focus:ring-0"
          />
        {/if}
        <span class="shrink-0 text-[11px] font-bold {passwordOk ? 'text-emerald-600' : 'text-ink-muted'}">
          {passwordOk ? "✓ 8+ chars" : `${password.length}/8 chars`}
        </span>
        <button
          type="button"
          class="text-ink-muted"
          aria-label={showPassword ? "Hide password" : "Show password"}
          on:click={() => (showPassword = !showPassword)}
        >
          {#if showPassword}
            <EyeOff size={16} />
          {:else}
            <Eye size={16} />
          {/if}
        </button>
      </div>
      <button
        type="button"
        class="h-10 rounded-xl bg-brand text-sm font-extrabold text-white disabled:opacity-60"
        disabled={busy}
        on:click={savePassword}
      >
        Set password
      </button>
      {#if passwordSet}
        <div class="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2">
          <p class="m-0 font-mono text-sm text-ink">{passwordSet}</p>
          <button type="button" class="inline-flex items-center gap-1 text-xs font-bold text-emerald-700" on:click={copyPassword}>
            <Copy size={14} aria-hidden="true" />
            Copy
          </button>
        </div>
      {/if}
    </div>
  {/if}
</AppDialog>
