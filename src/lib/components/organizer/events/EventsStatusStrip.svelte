<script>
  // @ts-nocheck
  /**
   * Five status cards. Tapping one filters the organiser events list.
   */
  import { createEventDispatcher } from "svelte";
  import Calendar from "lucide-svelte/icons/calendar";
  import CheckCircle2 from "lucide-svelte/icons/check-circle-2";
  import Clock from "lucide-svelte/icons/clock";
  import PencilLine from "lucide-svelte/icons/pencil-line";
  import XCircle from "lucide-svelte/icons/x-circle";

  /** @type {{ all: number, published: number, past: number, draft: number, cancelled: number }} */
  export let counts;
  export let active = "published";

  const dispatch = createEventDispatcher();

  $: items = [
    {
      id: "all",
      label: "Total events",
      badge: "All",
      helper: "All statuses",
      icon: Calendar,
      value: counts.all,
      badgeClass: "bg-brand-soft text-brand",
    },
    {
      id: "published",
      label: "Published",
      badge: "Live",
      helper: "Live & selling",
      icon: CheckCircle2,
      value: counts.published,
      badgeClass: "bg-emerald-50 text-emerald-700",
      pulse: true,
    },
    {
      id: "past",
      label: "Past",
      badge: "Ended",
      helper: "Completed",
      icon: Clock,
      value: counts.past,
      badgeClass: "bg-slate-100 text-slate-600",
    },
    {
      id: "draft",
      label: "Draft",
      badge: "Pending",
      helper: "Needs publishing",
      icon: PencilLine,
      value: counts.draft,
      badgeClass: "bg-amber-50 text-amber-700",
    },
    {
      id: "cancelled",
      label: "Cancelled",
      badge: "Closed",
      helper: "Archived",
      icon: XCircle,
      value: counts.cancelled,
      badgeClass: "bg-rose-50 text-rose-700",
    },
  ];
</script>

<div
  class="flex min-w-0 snap-x snap-mandatory gap-2.5 overflow-x-auto pb-0.5 [scrollbar-width:none] lg:grid lg:grid-cols-5 lg:overflow-visible [&::-webkit-scrollbar]:hidden"
  role="group"
  aria-label="Filter events by status"
>
  {#each items as item (item.id)}
    {@const selected = item.id === active}
    <button
      type="button"
      class="flex min-w-[136px] shrink-0 snap-start cursor-pointer flex-col gap-2 rounded-[18px] p-3.5 text-left transition-colors lg:min-w-0 {selected
        ? 'border-[1.5px] border-brand bg-brand-soft shadow-[0_6px_18px_-6px_rgba(255,90,31,0.18)]'
        : 'border border-[#ECE9E2] bg-white hover:border-[#CBD5E1]'}"
      aria-pressed={selected}
      on:click={() => dispatch("select", item.id)}
    >
      <span class="flex items-center justify-between gap-2">
        <span
          class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg {selected
            ? 'bg-white text-brand'
            : 'bg-[#FAF9F6] text-[#64748B]'}"
          aria-hidden="true"
        >
          <svelte:component this={item.icon} class="h-3.5 w-3.5" />
        </span>
        <span
          class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold {item.badgeClass}"
        >
          {#if item.pulse}
            <span class="relative flex h-1.5 w-1.5">
              <span
                class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
              ></span>
              <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
            </span>
          {/if}
          {item.badge}
        </span>
      </span>
      <span class="flex flex-col gap-0.5">
        <span class="font-display text-[22px] font-extrabold leading-none tabular-nums text-[#0F172A]">
          {item.value.toLocaleString()}
        </span>
        <span class="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
          {item.label}
        </span>
        <span class="text-[11px] font-medium text-[#94A3B8]">{item.helper}</span>
      </span>
    </button>
  {/each}
</div>
