<script>
  // @ts-nocheck
  import Clock from "lucide-svelte/icons/clock";
  import MapPin from "lucide-svelte/icons/map-pin";
  import ArrowRight from "lucide-svelte/icons/arrow-right";
  import EventCoverEmpty from "$lib/components/event/EventCoverEmpty.svelte";

  export let event;
  export let compact = false;

  let imageFailed = false;

  $: title = event?.name || event?.Event?.name || "Untitled event";
  $: venue = event?.venue || event?.Event?.venue || event?.location || "";
  $: dateRaw = event?.date || event?.Event?.date || event?.event_date || "";
  $: timeRaw = event?.time || event?.Event?.time || "";
  $: organizer = event?.organizer || event?.Event?.organizer || "";
  $: category = event?.category || event?.Event?.category || "";
  $: image =
    event?.imageUrl ||
    event?.Image?.publicUrl ||
    event?.Image?.file_path ||
    event?.image ||
    null;
  $: image, (imageFailed = false);
  $: href = event?.showcase
    ? "/marketplace"
    : event?.id || event?.Event?.id
      ? `/marketplace/eventDetails/${event?.id || event?.Event?.id}`
      : "/marketplace";
  $: priceLabel = formatPrice(event);
  $: showFrom = priceLabel !== "Free (RSVP)" && priceLabel !== "See tickets";
  $: dateStamp = formatDateStamp(dateRaw);
  $: timeLabel = formatStartTime(timeRaw);
  $: badgeTone = /tech/i.test(category)
    ? "blue"
    : /sport/i.test(category)
      ? "green"
      : "orange";

  function formatPrice(ev) {
    if (!ev) return "See tickets";
    const e = ev.Event || ev;
    if (ev.is_free_event || e.is_free_event || ev.price === 0 || ev.price === "Free") {
      return "Free (RSVP)";
    }
    if (ev.priceLabel) return ev.priceLabel;
    if (typeof ev.price === "string" && ev.price.includes("NLe")) {
      return ev.price.replace(/\s*[–—]\s*/g, " - ");
    }
    if (ev.minPrice != null && ev.maxPrice != null && ev.minPrice !== ev.maxPrice) {
      return `NLe ${ev.minPrice} - NLe ${ev.maxPrice}`;
    }
    if (ev.price != null && typeof ev.price === "number") {
      return `NLe ${ev.price}`;
    }
    if (e.ticket_price != null) return `NLe ${e.ticket_price}`;
    return "See tickets";
  }

  function parseEventDate(value) {
    if (!value) return null;
    const raw = String(value).trim();
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
  }

  function formatDateStamp(value) {
    const parsed = parseEventDate(value);
    if (!parsed) return null;
    return {
      month: parsed.toLocaleDateString("en-US", { month: "short" }),
      day: String(parsed.getDate()),
    };
  }

  function formatStartTime(value) {
    if (!value) return "";
    const raw = String(value).trim();
    const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?/);
    if (!match) return raw;
    const parsed = new Date(2000, 0, 1, Number(match[1]), Number(match[2]));
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  }

  $: badgeClass =
    badgeTone === "blue"
      ? "bg-accent-blue"
      : badgeTone === "green"
        ? "bg-green-600"
        : "bg-brand";
</script>

<article
  class="group flex h-full flex-col overflow-hidden rounded-2xl border border-paper-border bg-paper shadow-public-card transition-all duration-300 hover:-translate-y-1 hover:shadow-public-step sm:rounded-3xl {compact
    ? ''
    : ''}"
>
  <a {href} class="flex h-full flex-col text-inherit">
    <div class="relative aspect-[16/10] w-full overflow-hidden bg-slate-public sm:aspect-[10/9]">
      {#if image && !imageFailed}
        <img
          src={image}
          alt=""
          class="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
          on:error={() => (imageFailed = true)}
        />
      {:else}
        <EventCoverEmpty tone="dark" />
      {/if}
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-public/45 via-transparent to-slate-public/60"
        aria-hidden="true"
      ></div>

      <div class="absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
        {#if category}
          <span
            class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-slate-public/70 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md"
          >
            <span class="h-1.5 w-1.5 rounded-full {badgeClass}" aria-hidden="true"></span>
            {category}
          </span>
        {:else}
          <span></span>
        {/if}
        {#if dateStamp}
          <span
            class="flex min-w-11 flex-col items-center justify-center rounded-xl bg-paper/95 px-2 py-1 text-center leading-none shadow-md backdrop-blur-md"
          >
            <span class="text-xs font-bold uppercase tracking-wider text-brand">{dateStamp.month}</span>
            <span class="mt-0.5 font-display text-sm font-extrabold text-slate-public">{dateStamp.day}</span>
          </span>
        {/if}
      </div>

      {#if timeLabel}
        <span
          class="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-public/70 px-3 py-1 text-xs font-semibold text-white/95 backdrop-blur-md"
        >
          <Clock class="size-3 text-brand" aria-hidden="true" />
          {timeLabel}
        </span>
      {/if}
    </div>

    <div class="flex flex-1 flex-col gap-2 p-4 sm:gap-3 sm:p-5">
      {#if organizer}
        <p class="m-0 truncate text-xs font-bold uppercase tracking-wider text-brand">{organizer}</p>
      {/if}
      <h3 class="m-0 line-clamp-2 font-display text-base font-extrabold leading-tight tracking-tight text-ink sm:text-lg">
        {title}
      </h3>
      {#if venue}
        <p class="m-0 flex items-center gap-2 text-sm text-ink-secondary">
          <MapPin class="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <span class="truncate">{venue}</span>
        </p>
      {/if}

      <div class="mt-auto flex items-center justify-between gap-3 border-t border-paper-border pt-3">
        <div class="min-w-0">
          {#if showFrom}
            <span class="block text-xs font-semibold uppercase tracking-wider text-ink-muted">From</span>
          {/if}
          <span class="font-display text-lg font-extrabold text-ink">{priceLabel}</span>
        </div>
        <span
          class="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-brand px-4 font-display text-xs font-extrabold text-white shadow-public-cta transition-all"
        >
          View event
          <ArrowRight class="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </div>
  </a>
</article>
