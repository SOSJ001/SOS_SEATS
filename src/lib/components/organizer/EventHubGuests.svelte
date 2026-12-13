<script>
  // @ts-nocheck
  /** Guests tab. Status cards filter the roster. Share, QR, and CSV stay. */
  import Search from "lucide-svelte/icons/search";
  import X from "lucide-svelte/icons/x";
  import Download from "lucide-svelte/icons/download";
  import Share2 from "lucide-svelte/icons/share-2";
  import QrCode from "lucide-svelte/icons/qr-code";
  import Send from "lucide-svelte/icons/send";
  import Users from "lucide-svelte/icons/users";
  import Check from "lucide-svelte/icons/check";
  import Star from "lucide-svelte/icons/star";
  import Hourglass from "lucide-svelte/icons/hourglass";
  import ChevronUp from "lucide-svelte/icons/chevron-up";
  import ChevronDown from "lucide-svelte/icons/chevron-down";
  import EntryQrOverlay from "./EntryQrOverlay.svelte";
  import TicketRecipientDialog from "./TicketRecipientDialog.svelte";
  import ReshareWarningDialog from "./ReshareWarningDialog.svelte";
  import GuestSharePill from "./GuestSharePill.svelte";
  import Pagination from "$lib/components/authed/Pagination.svelte";
  import { initialsFromName } from "$lib/components/authed/authedLogout.js";
  import { downloadImage, shareImageDataUrl, showToast } from "$lib/store";
  import { guestTicketCardProps } from "$lib/client/ticketLayout";
  import { exportTicketCardPng } from "$lib/client/exportTicketCard";

  /** @type {any} */
  export let event = null;

  let searchQuery = "";
  /** @type {"all" | "checked_in" | "vip" | "pending"} */
  let statusFilter = "all";
  let tierFilter = "all";
  /** @type {"all" | "not-shared" | "shared"} */
  let shareFilter = "all";
  let pageIndex = 0;
  /** @type {"" | "name" | "status"} */
  let sortKey = "";
  /** @type {"asc" | "desc"} */
  let sortDir = "asc";
  /** @type {string[]} */
  let selected = [];
  let filterKey = "";

  let qrOpen = false;
  /** @type {any} */
  let qrGuest = null;
  /** @type {EntryQrOverlay} */
  let overlay;

  let recipientOpen = false;
  /** @type {any} */
  let recipientGuest = null;
  /** @type {"download" | "share"} */
  let recipientPrimary = "share";
  let warningOpen = false;
  /** @type {any} */
  let warningGuest = null;
  /** @type {"download" | "share"} */
  let warningVia = "share";
  let sending = false;

  const PAGE_SIZE = 5;

  function isCheckedIn(guest) {
    const s = String(guest?.status || "").toLowerCase();
    return s === "checked_in" || s === "checked-in";
  }

  function isPrivateIssued(guest) {
    const status = String(guest.status || "").toLowerCase();
    const type = String(guest.ticketType || "").toLowerCase();
    return (
      status === "issued" ||
      type === "private invite" ||
      guest.specialRequirements === "private_issue"
    );
  }

  function statusLabel(status) {
    const s = String(status || "").toLowerCase().replace(/_/g, "-");
    if (s === "checked-in") return "CHECKED IN";
    if (s === "confirmed") return "CONFIRMED";
    if (s === "issued") return "ISSUED";
    if (s === "pending") return "PENDING";
    const raw = String(status || "").trim();
    return raw ? raw.toUpperCase() : "Unknown";
  }

  function statusClass(status) {
    const s = String(status || "").toLowerCase().replace(/_/g, "-");
    if (s === "checked-in") return "bg-accent-green-soft text-accent-green";
    if (s === "confirmed") return "bg-accent-blue-soft text-accent-blue";
    if (s === "issued" || s === "pending") return "bg-amber-50 text-amber-700";
    return "bg-paper-cream text-ink-body";
  }

  function tierClass(guest) {
    if (isPrivateIssued(guest)) return "bg-brand-soft text-brand";
    if (String(guest?.ticketType || "").toLowerCase().includes("vip")) {
      return "bg-accent-blue-soft text-accent-blue";
    }
    return "border border-paper-border bg-paper-cream text-ink-body";
  }

  function channelLabel(guest) {
    if (isPrivateIssued(guest)) return "Organiser issue";
    const name = String(guest?.ticketType || "").trim().toLowerCase();
    if (!name) return "";
    const tiers = Array.isArray(event?.ticketTypes) ? event.ticketTypes : [];
    const tier = tiers.find(
      (t) => String(t?.name || "").trim().toLowerCase() === name
    );
    if (tier && Number(tier.price) === 0) return "Free";
    return "";
  }

  function contactLine(g) {
    if (g.phone && g.email) return g.phone;
    return g.phone || g.email || "";
  }

  function matchesShareFilter(g, filter) {
    if (filter === "all") return true;
    if (!g.qrToken) return false;
    return filter === "shared" ? Boolean(g.sharedAt) : !g.sharedAt;
  }

  function matchesStatus(g, filter) {
    if (filter === "checked_in") return isCheckedIn(g);
    if (filter === "vip") {
      return String(g.ticketType || "").toLowerCase().includes("vip");
    }
    if (filter === "pending") {
      return String(g.status || "").toLowerCase() === "pending";
    }
    return true;
  }

  function matchesSearch(g, q) {
    if (!q) return true;
    return (
      (g.name || "").toLowerCase().includes(q) ||
      (g.email || "").toLowerCase().includes(q) ||
      (g.phone || "").toLowerCase().includes(q) ||
      (g.ticketNumber || "").toLowerCase().includes(q) ||
      (g.ticketType || "").toLowerCase().includes(q) ||
      (g.status || "").toLowerCase().includes(q)
    );
  }

  $: guests = Array.isArray(event?.guests) ? event.guests : [];
  $: privateGuests = guests.filter((g) => g.qrToken);
  $: privateTotal = privateGuests.length;
  $: if (privateTotal === 0 && shareFilter !== "all") shareFilter = "all";
  $: sharedTotal = privateGuests.filter((g) => g.sharedAt).length;
  $: nextUnshared =
    privateGuests
      .filter((g) => !g.sharedAt)
      .sort((a, b) =>
        String(a.name || "").localeCompare(String(b.name || ""), undefined, {
          numeric: true,
        })
      )[0] || null;

  $: totalGuests = guests.length;
  $: checkedIn = guests.filter((g) => isCheckedIn(g)).length;
  $: checkedInPct =
    totalGuests > 0 ? Math.round((checkedIn / totalGuests) * 100) : 0;
  $: vipPasses = guests.filter((g) =>
    String(g.ticketType || "").toLowerCase().includes("vip")
  ).length;
  $: pending = guests.filter(
    (g) => String(g.status || "").toLowerCase() === "pending"
  ).length;

  $: cards = [
    {
      id: "all",
      label: "Total Guests",
      badge: "All",
      helper: "All attendees",
      icon: Users,
      iconClass: "bg-brand-soft text-brand",
      value: totalGuests,
    },
    {
      id: "checked_in",
      label: "Checked In",
      badge: `${checkedInPct}%`,
      helper: "Arrived attendees",
      icon: Check,
      iconClass: "bg-accent-green-soft text-accent-green",
      value: checkedIn,
    },
    {
      id: "vip",
      label: "VIP Passes",
      badge: "Priority",
      helper: "Priority attendees",
      icon: Star,
      iconClass: "bg-accent-blue-soft text-accent-blue",
      value: vipPasses,
    },
    {
      id: "pending",
      label: "Pending",
      badge: "Action",
      helper: "Awaiting action",
      icon: Hourglass,
      iconClass: "bg-amber-50 text-amber-600",
      value: pending,
    },
  ];

  $: tierOptions = [
    ...new Set(
      guests
        .map((g) => String(g.ticketType || "").trim())
        .filter(Boolean)
    ),
  ].sort((a, b) => a.localeCompare(b));

  $: filtered = (() => {
    const q = searchQuery.trim().toLowerCase();
    return guests.filter((g) => {
      if (!matchesShareFilter(g, shareFilter)) return false;
      if (!matchesStatus(g, statusFilter)) return false;
      if (tierFilter !== "all" && String(g.ticketType || "") !== tierFilter) {
        return false;
      }
      return matchesSearch(g, q);
    });
  })();

  $: ordered = (() => {
    const rows = [...filtered];
    if (!sortKey) return rows;
    rows.sort((a, b) => {
      const av = sortKey === "name" ? String(a.name || "") : statusLabel(a.status);
      const bv = sortKey === "name" ? String(b.name || "") : statusLabel(b.status);
      const cmp = av.localeCompare(bv, undefined, { numeric: true, sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });
    return rows;
  })();

  $: {
    const key = `${searchQuery}\0${tierFilter}\0${statusFilter}\0${shareFilter}`;
    if (key !== filterKey) {
      filterKey = key;
      if (pageIndex !== 0) pageIndex = 0;
    }
  }

  $: shown = ordered.slice(pageIndex * PAGE_SIZE, pageIndex * PAGE_SIZE + PAGE_SIZE);
  $: shownCount = shown.length;
  $: matchCount = ordered.length;

  $: {
    const allowed = new Set(shown.map((g) => g.id));
    const next = selected.filter((id) => allowed.has(id));
    if (next.length !== selected.length) selected = next;
  }

  $: allShownSelected = shownCount > 0 && shown.every((g) => selected.includes(g.id));
  $: someShownSelected = shown.some((g) => selected.includes(g.id));

  function setIndeterminate(node, value) {
    node.indeterminate = value;
    return {
      update(next) {
        node.indeterminate = next;
      },
    };
  }

  function toggleAll() {
    selected = allShownSelected ? [] : shown.map((g) => g.id);
  }

  function toggleOne(id) {
    selected = selected.includes(id)
      ? selected.filter((item) => item !== id)
      : [...selected, id];
  }

  function toggleSort(key) {
    if (sortKey !== key) {
      sortKey = key;
      sortDir = "asc";
      return;
    }
    if (sortDir === "asc") {
      sortDir = "desc";
      return;
    }
    sortKey = "";
    sortDir = "asc";
  }

  function showQr(guest) {
    if (!guest?.qrToken) return;
    qrGuest = guest;
    qrOpen = true;
  }

  async function buildPreview(guest) {
    if (!guest?.qrToken) throw new Error("Missing entry token");
    if (document.fonts?.ready) await document.fonts.ready;
    return exportTicketCardPng({ ...guestTicketCardProps(event, guest), scale: 1.5 });
  }

  function openRecipient(guest, via) {
    recipientGuest = guest;
    recipientPrimary = via;
    recipientOpen = true;
  }

  function startShare(guest, via) {
    if (sending || !guest) return;
    if (guest.sharedAt) {
      warningGuest = guest;
      warningVia = via;
      warningOpen = true;
      return;
    }
    openRecipient(guest, via);
  }

  function shareNext() {
    if (nextUnshared) startShare(nextUnshared, "share");
  }

  function onWarningNext() {
    if (nextUnshared) openRecipient(nextUnshared, warningVia);
  }

  function onWarningAgain() {
    if (warningGuest) openRecipient(warningGuest, warningVia);
  }

  function onRecipientConfirm(e) {
    const { via, name } = e.detail;
    sendTicket(recipientGuest, via, name);
  }

  async function sendTicket(guest, via, name) {
    if (sending || !guest) return;
    sending = true;
    const filename = `ticket-${guest.ticketNumber || guest.id}.png`;
    try {
      let url;
      try {
        url = await buildPreview(guest);
      } catch {
        showToast(
          "error",
          via === "download" ? "Download failed" : "Share failed",
          "Could not build ticket image."
        );
        return;
      }
      if (!url) return;

      if (via === "download") {
        downloadImage(url, filename);
        await recordShared(guest, "download", name);
        return;
      }

      let result;
      try {
        result = await shareImageDataUrl({
          dataUrl: url,
          filename,
          title: event.title || "Ticket",
          text: `Entry ticket for ${name || guest.name || "guest"}`,
        });
      } catch (err) {
        if (err?.name === "AbortError") return;
        showToast("error", "Share failed", "Could not share ticket.");
        return;
      }
      const usedShareSheet =
        result?.method === "web-share-file" ||
        result?.method === "web-share-url";
      await recordShared(guest, usedShareSheet ? "share" : "download", name);
    } finally {
      sending = false;
    }
  }

  async function recordShared(guest, via, name) {
    try {
      const res = await fetch(
        `/api/events/${event.id}/guests/${guest.id}/shared`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ via, name: name || undefined }),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error(data?.error || "Save failed");
      event.guests = event.guests.map((g) =>
        g.id === guest.id
          ? {
              ...g,
              name: data.name,
              sharedAt: data.sharedAt,
              sharedVia: data.sharedVia,
              shareCount: data.shareCount,
            }
          : g
      );
    } catch {
      showToast(
        "error",
        "Not saved",
        "Ticket sent, but we couldn't save that it was shared."
      );
    }
  }

  function writeCsv(rows) {
    const header = [
      "Name",
      "Email",
      "Phone",
      "Ticket Type",
      "Status",
      "Ticket Number",
    ];
    const lines = rows.map((g) =>
      [g.name, g.email, g.phone, g.ticketType, g.status, g.ticketNumber]
        .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], {
      type: "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${event?.title || "guests"}-guest-list.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    writeCsv(filtered);
  }

  function exportSelected() {
    writeCsv(shown.filter((g) => selected.includes(g.id)));
  }

  $: shareChips = [
    { id: "all", label: "All", count: guests.length },
    { id: "not-shared", label: "Not shared", count: privateTotal - sharedTotal },
    { id: "shared", label: "Shared", count: sharedTotal },
  ];
</script>

{#if event}
  <div class="flex w-full min-w-0 flex-col gap-3.5 lg:gap-4">
    <div
      class="flex min-w-0 snap-x snap-mandatory gap-2.5 overflow-x-auto pb-0.5 [scrollbar-width:none] lg:grid lg:grid-cols-4 lg:gap-3.5 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
      role="group"
      aria-label="Filter guests"
    >
      {#each cards as card (card.id)}
        {@const on = statusFilter === card.id}
        <button
          type="button"
          class="flex min-w-[144px] shrink-0 snap-start cursor-pointer flex-col gap-2 rounded-[18px] p-3.5 text-left sm:p-4 lg:min-w-0 {on
            ? 'border-[1.5px] border-brand bg-brand-soft'
            : 'border border-paper-border bg-paper hover:border-ink-muted'}"
          aria-pressed={on}
          on:click={() => (statusFilter = card.id)}
        >
          <span class="flex items-center justify-between gap-2">
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] {card.iconClass}"
              aria-hidden="true"
            >
              <svelte:component this={card.icon} class="h-3.5 w-3.5" />
            </span>
            <span class="rounded-md bg-white/80 px-1.5 py-0.5 text-[10.5px] font-bold text-ink-body">
              {card.badge}
            </span>
          </span>
          <span class="flex flex-col gap-0.5">
            <span class="font-public text-[22px] font-bold leading-none tabular-nums text-ink">
              {card.value}
            </span>
            <span class="text-[10.5px] font-bold uppercase tracking-[0.06em] text-ink-secondary">
              {card.label}
            </span>
            <span class="text-[11px] text-ink-muted">{card.helper}</span>
          </span>
        </button>
      {/each}
    </div>

    <div class="flex flex-col gap-2 rounded-[18px] border border-paper-border bg-paper px-3.5 py-3 sm:px-4">
      <div class="flex items-center justify-between gap-3">
        <span class="inline-flex items-center gap-2 text-[12px] font-bold text-ink">
          <span class="h-2 w-2 shrink-0 rounded-full bg-accent-green" aria-hidden="true"></span>
          Live Gate Check-In
        </span>
        <span class="text-[11.5px] font-semibold tabular-nums text-ink-secondary">
          {checkedIn} / {totalGuests} arrived ({checkedInPct}%)
        </span>
      </div>
      <div class="h-1.5 w-full overflow-hidden rounded-full bg-paper-border">
        <div class="h-full rounded-full bg-accent-green" style="width: {checkedInPct}%"></div>
      </div>
    </div>

    {#if selected.length > 0}
      <div class="flex items-center justify-between gap-3 rounded-[16px] bg-slate-public px-4 py-2.5 text-white shadow-lg">
        <span class="rounded-md bg-white/10 px-2 py-1 text-[12px] font-bold tabular-nums">
          {selected.length} selected
        </span>
        <span class="flex items-center gap-2">
          <button
            type="button"
            class="cursor-pointer rounded-[10px] bg-white/10 px-3 py-1.5 text-[12px] font-bold text-white hover:bg-white/15"
            on:click={exportSelected}
          >
            Export CSV
          </button>
          <button
            type="button"
            class="cursor-pointer rounded-[10px] px-2 py-1.5 text-[12px] font-semibold text-white/80 hover:text-white"
            on:click={() => (selected = [])}
          >
            Clear
          </button>
        </span>
      </div>
    {/if}

    <div class="flex flex-col justify-between gap-2.5 rounded-[20px] border border-paper-border bg-paper p-3 shadow-public-card sm:flex-row sm:items-center sm:p-3.5">
      <div class="relative min-w-0 flex-1">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
        <input
          type="text"
          bind:value={searchQuery}
          placeholder="Search name, phone, email, or ticket code"
          class="h-10 w-full rounded-[12px] border border-paper-border bg-paper-cream pl-10 pr-8 text-[12.5px] text-ink outline-none placeholder:text-ink-muted focus:border-brand focus:bg-paper"
        />
        {#if searchQuery}
          <button
            type="button"
            class="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:text-ink"
            aria-label="Clear search"
            on:click={() => (searchQuery = "")}
          >
            <X class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        {/if}
      </div>
      <div class="grid shrink-0 grid-cols-[1fr_auto] items-center gap-2 sm:flex">
        <select
          bind:value={tierFilter}
          aria-label="Ticket tier"
          class="h-10 rounded-[12px] border border-paper-border bg-paper px-3 text-[12.5px] font-semibold text-ink-body"
        >
          <option value="all">All tiers</option>
          {#each tierOptions as name}
            <option value={name}>{name}</option>
          {/each}
        </select>
        {#if privateTotal > 0}
          <button
            type="button"
            class="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-paper-border bg-paper px-3 text-[12.5px] font-bold text-ink hover:bg-paper-cream disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!nextUnshared || sending}
            title={nextUnshared ? "Share the next unshared private ticket" : "All private tickets shared"}
            on:click={shareNext}
          >
            <Send class="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span class="hidden sm:inline">Share next</span>
          </button>
        {/if}
        <button
          type="button"
          class="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] bg-brand px-3.5 text-[12.5px] font-bold text-white hover:brightness-95 sm:px-4 font-display"
          on:click={exportCsv}
        >
          <Download class="h-4 w-4" aria-hidden="true" />
          Export
        </button>
      </div>
    </div>

    {#if privateTotal > 0}
      <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by share status">
        {#each shareChips as chip (chip.id)}
          <button
            type="button"
            class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold {shareFilter === chip.id
              ? 'border border-brand bg-brand text-white'
              : 'border border-paper-border bg-paper text-ink hover:bg-paper-cream'}"
            aria-pressed={shareFilter === chip.id}
            on:click={() => (shareFilter = chip.id)}
          >
            {chip.label}
            <span class="tabular-nums opacity-80">{chip.count}</span>
          </button>
        {/each}
      </div>
    {/if}

    <div class="flex flex-col gap-3 lg:hidden">
      <div class="flex items-center justify-between gap-3 px-1">
        <label class="inline-flex items-center gap-2 text-[12px] font-semibold text-ink-body">
          <input
            type="checkbox"
            class="h-4 w-4 accent-brand"
            checked={allShownSelected}
            use:setIndeterminate={someShownSelected && !allShownSelected}
            on:change={toggleAll}
            disabled={shownCount === 0}
          />
          Select all
        </label>
        <span class="text-[12px] font-semibold tabular-nums text-ink-secondary">{shownCount} shown</span>
      </div>

      {#if shownCount === 0}
        <div class="rounded-[18px] border border-paper-border bg-paper px-4 py-10 text-center text-[13px] text-ink-secondary">
          No guests found.
        </div>
      {:else}
        {#each shown as guest (guest.id)}
          <article class="space-y-2.5 rounded-[18px] border border-paper-border bg-paper p-3.5 shadow-public-card">
            <div class="flex items-start gap-2.5">
              <input
                type="checkbox"
                class="mt-2.5 h-4 w-4 shrink-0 accent-brand"
                checked={selected.includes(guest.id)}
                aria-label="Select {guest.name}"
                on:change={() => toggleOne(guest.id)}
              />
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper-cream text-[11px] font-bold text-ink-body">
                {initialsFromName(guest.name)}
              </span>
              <div class="min-w-0 flex-1">
                {#if guest.qrToken}
                  <button
                    type="button"
                    class="block max-w-full cursor-pointer truncate text-left text-[14px] font-bold text-ink"
                    on:click={() => showQr(guest)}
                  >
                    {guest.name}
                  </button>
                {:else}
                  <p class="m-0 truncate text-[14px] font-bold text-ink">{guest.name}</p>
                {/if}
                {#if contactLine(guest)}
                  <p class="m-0 truncate text-[12px] text-ink-secondary">{contactLine(guest)}</p>
                {/if}
              </div>
              <span class="shrink-0 rounded-md px-2 py-1 text-[10px] font-bold {statusClass(guest.status)}">
                {statusLabel(guest.status)}
              </span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex max-w-[60%] truncate rounded-md px-2 py-0.5 text-[11px] font-bold {tierClass(guest)}">
                {guest.ticketType || "Ticket"}
              </span>
              {#if guest.ticketNumber}
                <span class="truncate font-mono text-[11px] text-ink-secondary">#{guest.ticketNumber}</span>
              {/if}
            </div>
            {#if guest.qrToken}
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-brand-soft px-2.5 text-[12px] font-bold text-brand"
                  on:click={() => showQr(guest)}
                >
                  <QrCode class="h-3.5 w-3.5" aria-hidden="true" />
                  Show QR
                </button>
                <button
                  type="button"
                  class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-paper-border bg-paper text-ink disabled:opacity-50"
                  aria-label="Download ticket"
                  disabled={sending}
                  on:click={() => startShare(guest, "download")}
                >
                  <Download class="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-paper-border bg-paper text-ink disabled:opacity-50"
                  aria-label="Share ticket"
                  disabled={sending}
                  on:click={() => startShare(guest, "share")}
                >
                  <Share2 class="h-4 w-4" aria-hidden="true" />
                </button>
                <GuestSharePill {guest} />
              </div>
            {/if}
          </article>
        {/each}
      {/if}

      {#if matchCount > 0}
        <Pagination
          bind:page={pageIndex}
          pageSize={PAGE_SIZE}
          total={matchCount}
          label="guests"
          class="rounded-[16px] border border-paper-border bg-paper px-4 py-3"
        />
      {/if}
    </div>

    <div class="hidden overflow-hidden rounded-[24px] border border-paper-border bg-paper shadow-public-card lg:block">
      <table class="w-full table-fixed border-collapse text-left">
        <thead>
          <tr class="border-b border-paper-border bg-paper-cream/60 text-[11px] font-bold uppercase tracking-[0.04em] text-ink-secondary">
            <th class="w-[6%] px-3 py-3">
              <input
                type="checkbox"
                class="h-4 w-4 accent-brand"
                checked={allShownSelected}
                use:setIndeterminate={someShownSelected && !allShownSelected}
                aria-label="Select all"
                disabled={shownCount === 0}
                on:change={toggleAll}
              />
            </th>
            <th class="w-[24%] px-2 py-3">
              <button type="button" class="inline-flex cursor-pointer items-center gap-1" on:click={() => toggleSort("name")}>
                Guest Name
                {#if sortKey === "name"}
                  {#if sortDir === "asc"}
                    <ChevronUp class="h-3.5 w-3.5" aria-hidden="true" />
                  {:else}
                    <ChevronDown class="h-3.5 w-3.5" aria-hidden="true" />
                  {/if}
                {/if}
              </button>
            </th>
            <th class="w-[20%] px-2 py-3">Contact &amp; Channel</th>
            <th class="w-[16%] px-2 py-3">Ticket Tier</th>
            <th class="w-[14%] px-2 py-3">
              <button type="button" class="inline-flex cursor-pointer items-center gap-1" on:click={() => toggleSort("status")}>
                Status
                {#if sortKey === "status"}
                  {#if sortDir === "asc"}
                    <ChevronUp class="h-3.5 w-3.5" aria-hidden="true" />
                  {:else}
                    <ChevronDown class="h-3.5 w-3.5" aria-hidden="true" />
                  {/if}
                {/if}
              </button>
            </th>
            <th class="w-[20%] px-3 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {#if shownCount === 0}
            <tr>
              <td colspan="6" class="px-4 py-10 text-center text-[13px] text-ink-secondary">No guests found.</td>
            </tr>
          {:else}
            {#each shown as guest (guest.id)}
              <tr class="border-b border-paper-cream last:border-0">
                <td class="px-3 py-3">
                  <input
                    type="checkbox"
                    class="h-4 w-4 accent-brand"
                    checked={selected.includes(guest.id)}
                    aria-label="Select {guest.name}"
                    on:change={() => toggleOne(guest.id)}
                  />
                </td>
                <td class="px-2 py-3">
                  <div class="flex min-w-0 items-center gap-2.5">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper-cream text-[11px] font-bold text-ink-body">
                      {initialsFromName(guest.name)}
                    </span>
                    <div class="min-w-0">
                      {#if guest.qrToken}
                        <button
                          type="button"
                          class="block max-w-full cursor-pointer truncate text-left text-[13px] font-bold text-ink hover:text-brand"
                          on:click={() => showQr(guest)}
                        >
                          {guest.name}
                        </button>
                      {:else}
                        <p class="m-0 truncate text-[13px] font-bold text-ink">{guest.name}</p>
                      {/if}
                      {#if guest.ticketNumber}
                        <p class="m-0 truncate font-mono text-[11px] text-ink-muted">#{guest.ticketNumber}</p>
                      {/if}
                    </div>
                  </div>
                </td>
                <td class="px-2 py-3">
                  <p class="m-0 truncate text-[12.5px] text-ink">{contactLine(guest) || "No contact"}</p>
                  {#if channelLabel(guest)}
                    <p class="m-0 truncate text-[11px] text-ink-muted">{channelLabel(guest)}</p>
                  {/if}
                </td>
                <td class="px-2 py-3">
                  <span class="inline-flex max-w-full truncate rounded-md px-2 py-0.5 text-[11px] font-bold {tierClass(guest)}">
                    {guest.ticketType || "Ticket"}
                  </span>
                </td>
                <td class="px-2 py-3">
                  <div class="flex flex-col items-start gap-1">
                    <span class="rounded-md px-2 py-0.5 text-[10px] font-bold {statusClass(guest.status)}">
                      {statusLabel(guest.status)}
                    </span>
                    {#if guest.qrToken}
                      <GuestSharePill {guest} />
                    {/if}
                  </div>
                </td>
                <td class="px-3 py-3">
                  {#if guest.qrToken}
                    <div class="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        class="inline-flex h-8 cursor-pointer items-center rounded-lg bg-brand-soft px-2.5 text-[12px] font-bold text-brand"
                        on:click={() => showQr(guest)}
                      >
                        Show QR
                      </button>
                      <button
                        type="button"
                        class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-paper-border bg-paper disabled:opacity-50"
                        aria-label="Download ticket"
                        disabled={sending}
                        on:click={() => startShare(guest, "download")}
                      >
                        <Download class="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-paper-border bg-paper disabled:opacity-50"
                        aria-label="Share ticket"
                        disabled={sending}
                        on:click={() => startShare(guest, "share")}
                      >
                        <Share2 class="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  {:else}
                    <p class="m-0 text-right text-[12px] text-ink-muted">No pending actions</p>
                  {/if}
                </td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
      {#if matchCount > 0}
        <Pagination
          bind:page={pageIndex}
          pageSize={PAGE_SIZE}
          total={matchCount}
          label="guests"
          class="border-t border-paper-border bg-paper-cream/60 px-6 py-3.5"
        />
      {/if}
    </div>
  </div>

  <EntryQrOverlay bind:this={overlay} bind:open={qrOpen} {event} guest={qrGuest} />
  <ReshareWarningDialog
    bind:open={warningOpen}
    guest={warningGuest}
    hasNext={Boolean(nextUnshared)}
    on:next={onWarningNext}
    on:again={onWarningAgain}
  />
  <TicketRecipientDialog
    bind:open={recipientOpen}
    guest={recipientGuest}
    primary={recipientPrimary}
    on:confirm={onRecipientConfirm}
  />
{/if}
