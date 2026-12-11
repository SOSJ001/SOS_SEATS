<script>
  // @ts-nocheck
  /**
   * Invite Staff. The organiser shell draws the sidebar and the top bars.
   */
  import { invalidateAll } from "$app/navigation";
  import CreateStaffCard from "$lib/components/staff/CreateStaffCard.svelte";
  import EditStaffModal from "$lib/components/staff/EditStaffModal.svelte";
  import StaffCredentialHandoff from "$lib/components/staff/StaffCredentialHandoff.svelte";
  import StaffNotice from "$lib/components/staff/StaffNotice.svelte";
  import StaffRosterPanel from "$lib/components/staff/StaffRosterPanel.svelte";

  export let data;

  $: staff = data.staff || [];
  $: eligibleEvents = data.eligibleEvents || [];

  /** @type {"staff" | "invite"} */
  let mobileTab = "staff";
  let formKey = 0;
  /** @type {{ contact: string, password: string, label: string } | null} */
  let handoff = null;
  /** @type {{ tone: "error" | "success", text: string } | null} */
  let inviteNotice = null;
  /** @type {string | null} */
  let editingId = null;

  $: editing = staff.find((member) => member.id === editingId) || null;

  function createAnother() {
    handoff = null;
    inviteNotice = null;
    formKey += 1;
    mobileTab = "invite";
  }

  function onResult(event) {
    const detail = event.detail;
    invalidateAll();
    if (detail.alreadyStaff) {
      handoff = null;
      inviteNotice = { tone: "success", text: detail.message };
      mobileTab = "invite";
      return;
    }
    handoff = {
      contact: detail.contact,
      password: detail.password,
      label: detail.label || "",
    };
    inviteNotice = detail.labelWarning
      ? { tone: "error", text: detail.labelWarning }
      : null;
    mobileTab = "staff";
  }
</script>

<svelte:head>
  <title>Invite Staff | SOS SEATS</title>
</svelte:head>

<div class="mx-auto flex w-full max-w-[1120px] flex-col gap-4 pb-6">
  {#if data.loadError}
    <StaffNotice tone="error">
      Couldn't load your staff and events. Refresh the page to try again.
    </StaffNotice>
  {/if}

  <div
    class="relative grid w-full grid-cols-2 rounded-[12px] border border-paper-border bg-paper-cream p-1 lg:hidden"
    role="tablist"
  >
    <span
      class="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-[9px] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.08)] transition-transform duration-200 ease-out {mobileTab === 'invite'
        ? 'translate-x-full'
        : ''}"
      aria-hidden="true"
    ></span>
    <button
      type="button"
      role="tab"
      class="relative z-10 px-2 py-2 text-sm font-bold {mobileTab === 'staff' ? 'text-ink' : 'text-ink-secondary'}"
      aria-selected={mobileTab === "staff"}
      on:click={() => (mobileTab = "staff")}
    >
      Active Staff <span class={mobileTab === "staff" ? "text-brand" : ""}>({staff.length})</span>
    </button>
    <button
      type="button"
      role="tab"
      class="relative z-10 px-2 py-2 text-sm font-bold {mobileTab === 'invite' ? 'text-ink' : 'text-ink-secondary'}"
      aria-selected={mobileTab === "invite"}
      on:click={() => (mobileTab = "invite")}
    >
      + Invite Staff
    </button>
  </div>

  <div class="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-12">
    <div class="flex-col gap-4 lg:col-span-7 {mobileTab === 'staff' ? 'flex' : 'hidden lg:flex'}">
        {#if handoff}
          <div class="lg:hidden">
            <StaffCredentialHandoff
              contact={handoff.contact}
              password={handoff.password}
              label={handoff.label}
              on:again={createAnother}
            />
          </div>
        {/if}
        {#if inviteNotice && handoff}
          <div class="lg:hidden">
            <StaffNotice tone={inviteNotice.tone}>{inviteNotice.text}</StaffNotice>
          </div>
        {/if}
        <StaffRosterPanel
          {staff}
          {eligibleEvents}
          on:edit={(event) => (editingId = event.detail.id)}
          on:revoked={() => {
            editingId = null;
            invalidateAll();
          }}
        />
    </div>

    <div class="flex-col gap-4 lg:sticky lg:top-6 lg:col-span-5 {mobileTab === 'invite' ? 'flex' : 'hidden lg:flex'}">
        {#if handoff}
          <div class="hidden lg:block">
            <StaffCredentialHandoff
              contact={handoff.contact}
              password={handoff.password}
              label={handoff.label}
              on:again={createAnother}
            />
          </div>
        {/if}
        {#key formKey}
          <CreateStaffCard
            {eligibleEvents}
            notice={inviteNotice}
            on:notice={(event) => (inviteNotice = event.detail)}
            on:result={onResult}
          />
        {/key}
    </div>
  </div>
</div>

<EditStaffModal
  staff={editing}
  {eligibleEvents}
  on:close={() => (editingId = null)}
  on:changed={() => invalidateAll()}
/>
