<script>
  // @ts-nocheck
  /**
   * Shared Organiser Stat Card Grid — consistent across /dashboard and /events.
   *
   * @typedef {{
   *   key?: string,
   *   label: string,
   *   value: string | number,
   *   sublabel?: string,
   *   badge?: string,
   *   tone?: 'brand' | 'emerald' | 'amber' | 'rose' | 'neutral',
   *   icon?: any,
   *   spanFullMobile?: boolean
   * }} StatItem
   */
  import { createEventDispatcher } from "svelte";

  /** @type {StatItem[]} */
  export let items = [];
  /** Active filter key when cards act as interactive filters (used on /events) */
  export let activeKey = "";
  /** Set true on /events so tapping a card selects that filter */
  export let interactive = false;

  const dispatch = createEventDispatcher();

  const TONES = {
    brand: {
      iconWrap: "bg-brand-soft text-brand",
      badge: "bg-brand-soft text-brand border-brand/20",
    },
    emerald: {
      iconWrap: "bg-emerald-50 text-emerald-600",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    },
    amber: {
      iconWrap: "bg-amber-50 text-amber-600",
      badge: "bg-amber-50 text-amber-700 border-amber-200/80",
    },
    rose: {
      iconWrap: "bg-rose-50 text-rose-600",
      badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    },
    neutral: {
      iconWrap: "bg-paper-cream text-ink-secondary",
      badge: "bg-paper-cream text-ink-secondary border-paper-border",
    },
  };

  $: desktopCols =
    items.length === 4
      ? "lg:grid-cols-4"
      : items.length === 2
        ? "lg:grid-cols-2"
        : "lg:grid-cols-3";
</script>

<section
  aria-label="Key metrics"
  class="grid grid-cols-2 gap-2.5 {desktopCols} lg:gap-4"
>
  {#each items as item}
    {@const tone = TONES[item.tone || "brand"] || TONES.brand}
    {@const isSelected = interactive && item.key && activeKey === item.key}
    {@const spanCls = item.spanFullMobile ? "col-span-2 lg:col-span-1" : ""}

    <svelte:element
      this={interactive ? "button" : "div"}
      type={interactive ? "button" : undefined}
      aria-pressed={interactive ? isSelected : undefined}
      on:click={() => interactive && item.key && dispatch("select", item.key)}
      class="group flex flex-col justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all duration-150 lg:p-4 {spanCls} {isSelected
        ? 'border-brand/55 bg-brand-soft/55 shadow-[0_4px_14px_-4px_rgba(249,115,22,0.16)] ring-1 ring-brand/25'
        : 'border-paper-border bg-white shadow-[0_2px_10px_-3px_rgba(18,4,28,0.04)]'} {interactive
        ? 'cursor-pointer hover:-translate-y-0.5 hover:border-brand/40'
        : ''}"
    >
      <div class="flex w-full items-center justify-between gap-2">
        {#if item.icon}
          <span
            class="flex size-8 items-center justify-center rounded-xl transition-transform duration-150 group-hover:scale-105 {tone.iconWrap}"
            aria-hidden="true"
          >
            <svelte:component this={item.icon} class="size-4" />
          </span>
        {/if}

        {#if item.badge}
          <span
            class="rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide tabular-nums {tone.badge}"
          >
            {item.badge}
          </span>
        {/if}
      </div>

      <div>
        <p
          class="m-0 font-display text-[22px] font-extrabold leading-tight tracking-tight tabular-nums text-ink lg:text-[26px]"
        >
          {item.value}
        </p>
        <p
          class="m-0 mt-0.5 text-[11px] font-extrabold uppercase tracking-wider text-ink-secondary"
        >
          {item.label}
        </p>
        {#if item.sublabel}
          <p class="m-0 mt-0.5 hidden text-[11px] font-medium text-ink-secondary/80 lg:block">
            {item.sublabel}
          </p>
        {/if}
      </div>
    </svelte:element>
  {/each}
</section>
