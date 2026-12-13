<script>
  // @ts-nocheck
  /** Event hub Settings tab: category, tags, links, contact email, order limit. */
  import { enhance } from "$app/forms";
  import { page } from "$app/stores";
  import Search from "lucide-svelte/icons/search";
  import Link2 from "lucide-svelte/icons/link-2";
  import Ticket from "lucide-svelte/icons/ticket";
  import Mail from "lucide-svelte/icons/mail";
  import Globe from "lucide-svelte/icons/globe";
  import Instagram from "lucide-svelte/icons/instagram";
  import Facebook from "lucide-svelte/icons/facebook";
  import AtSign from "lucide-svelte/icons/at-sign";
  import ChevronDown from "lucide-svelte/icons/chevron-down";
  import Minus from "lucide-svelte/icons/minus";
  import Plus from "lucide-svelte/icons/plus";
  import TagInput from "$lib/components/organizer/TagInput.svelte";
  import { DEFAULT_CATEGORY, EVENT_CATEGORIES, isEventCategory } from "$lib/eventCategories";
  import { EVENT_LIMITS } from "$lib/eventLimits";
  import { showToast } from "$lib/store";

  /** @type {{ category: string, tags: string[], website: string, social_media: { facebook: string, twitter: string, instagram: string }, contact_email: string, maxPerOrder: number }} */
  export let settings;
  /** @type {{ error?: string, values?: any, success?: boolean } | null} */
  export let form = null;

  const CATEGORY_CHIPS = [
    "Music & Concerts",
    "Festivals",
    "Nightlife & Parties",
    "Other",
  ];
  const SUGGESTED_TAGS = ["afrobeats", "rooftop", "freetown", "vip"];
  const MAX_PRESETS = [1, 2, 4, 6, 10];

  /** @type {'discovery' | 'links' | 'max' | 'contact'} */
  let activeSection = "discovery";
  let saving = false;
  let values = fromSettings(form?.values || settings);
  let baseline = fromSettings(form?.values || settings);

  function fromSettings(s) {
    const social = s?.social_media || {};
    return {
      category: isEventCategory(s?.category) ? s.category : DEFAULT_CATEGORY,
      tags: Array.isArray(s?.tags) ? [...s.tags] : [],
      website: s?.website || "",
      facebook: social.facebook || s?.facebook || "",
      twitter: social.twitter || s?.twitter || "",
      instagram: social.instagram || s?.instagram || "",
      contact_email: s?.contact_email || "",
      maxPerOrder: String(s?.maxPerOrder ?? 1),
    };
  }

  function tagsKey(tags) {
    return [...(tags || [])].map(String).sort().join("\0");
  }

  function same(a, b) {
    return (
      a.category === b.category &&
      tagsKey(a.tags) === tagsKey(b.tags) &&
      a.website === b.website &&
      a.facebook === b.facebook &&
      a.twitter === b.twitter &&
      a.instagram === b.instagram &&
      a.contact_email === b.contact_email &&
      a.maxPerOrder === b.maxPerOrder
    );
  }

  function cleanTag(value) {
    return String(value || "")
      .replace(/^#+/, "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function addSuggested(raw) {
    const tag = cleanTag(raw);
    if (!tag) return;
    if (values.tags.length >= EVENT_LIMITS.tagsMax) return;
    if (tag.length > EVENT_LIMITS.tagLength) return;
    if (values.tags.includes(tag)) return;
    values.tags = [...values.tags, tag];
  }

  function clampMax(n) {
    const v = Math.round(Number(n));
    if (!Number.isFinite(v)) return 1;
    return Math.min(EVENT_LIMITS.maxPerOrderMax, Math.max(1, v));
  }

  function setMax(n) {
    values.maxPerOrder = String(clampMax(n));
  }

  function bumpMax(delta) {
    setMax(Number(values.maxPerOrder) + delta);
  }

  function onMaxInput(e) {
    const raw = e.currentTarget.value;
    if (raw === "") {
      values.maxPerOrder = "";
      return;
    }
    setMax(raw);
  }

  function onMaxBlur() {
    setMax(values.maxPerOrder === "" ? 1 : values.maxPerOrder);
  }

  $: action = `?id=${encodeURIComponent($page.url.searchParams.get("id") || "")}&tab=settings&/saveSettings`;
  $: dirty = !same(values, baseline);
  $: filledLinks = [values.website, values.instagram, values.facebook, values.twitter].filter(
    (v) => String(v || "").trim()
  ).length;
  $: maxNum = clampMax(values.maxPerOrder === "" ? 1 : values.maxPerOrder);
  $: emailSet = Boolean(String(values.contact_email || "").trim());

  function submit() {
    saving = true;
    return async ({ result, update }) => {
      saving = false;
      if (result.type === "success") {
        await update({ reset: false });
        values = fromSettings(settings);
        baseline = fromSettings(settings);
        showToast("success", "Settings saved", "Your event settings have been updated.");
      } else if (result.type === "failure") {
        await update({ reset: false });
        showToast("error", "Save failed", result.data?.error || "Could not save settings");
      } else {
        await update();
      }
    };
  }

  const selectClass =
    "h-[44px] w-full cursor-pointer rounded-xl border border-paper-border bg-paper-cream px-3 text-[13px] font-semibold text-ink outline-none focus:border-brand focus:bg-paper";
</script>

<form
  class="mx-auto flex w-full max-w-[1220px] flex-col"
  method="POST"
  {action}
  use:enhance={submit}
>
  <div
    class="overflow-hidden rounded-[20px] border border-paper-border bg-paper shadow-public-card lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none"
  >
    <div class="lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
      <div class="lg:col-span-7 lg:space-y-5">
        <!-- Discovery & Search -->
        <section
          class="border-b border-paper-border lg:rounded-[24px] lg:border lg:border-paper-border lg:bg-paper lg:p-6 lg:shadow-public-card"
        >
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3.5 py-3 text-left lg:hidden {activeSection === 'discovery'
              ? 'bg-brand-faint'
              : 'bg-paper'}"
            on:click={() => (activeSection = "discovery")}
            aria-expanded={activeSection === "discovery"}
          >
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Search class="h-4 w-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-bold text-ink">Discovery & Search</span>
            </span>
            <span
              class="max-w-[42%] truncate rounded-md bg-brand-soft px-2 py-0.5 text-[10.5px] font-bold text-brand"
            >
              {values.category} · {values.tags.length} tags
            </span>
            <ChevronDown
              class="h-4 w-4 shrink-0 text-ink-muted transition-transform {activeSection === 'discovery'
                ? 'rotate-180'
                : ''}"
              aria-hidden="true"
            />
          </button>

          <div class="mb-5 hidden items-start gap-2.5 lg:flex">
            <span
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Search class="h-4 w-4" />
            </span>
            <div class="min-w-0">
              <h2 class="m-0 font-display text-[15px] font-extrabold text-ink">Discovery & Search</h2>
              <p class="m-0 mt-0.5 text-[12px] leading-snug text-ink-secondary">
                Helps attendees find your event in Browse and on the homepage
              </p>
            </div>
          </div>

          <div
            class="space-y-5 px-3.5 pb-4 pt-1 lg:p-0 {activeSection === 'discovery'
              ? ''
              : 'max-lg:hidden'}"
          >
            <div class="space-y-2">
              <label for="settings-category" class="block text-[12px] font-bold text-ink">
                Event category
              </label>
              <select
                id="settings-category"
                name="category"
                class={selectClass}
                bind:value={values.category}
              >
                {#each EVENT_CATEGORIES as category}
                  <option value={category}>{category}</option>
                {/each}
              </select>
              <div
                class="flex flex-nowrap gap-2 overflow-x-auto pt-0.5 [scrollbar-width:none] lg:flex-wrap [&::-webkit-scrollbar]:hidden"
              >
                {#each CATEGORY_CHIPS as chip}
                  <button
                    type="button"
                    class="h-8 shrink-0 cursor-pointer rounded-lg border px-3 text-[12px] font-bold transition {values.category === chip
                      ? 'border-ink bg-ink text-white'
                      : 'border-paper-border bg-paper-cream text-ink-body hover:bg-paper'}"
                    on:click={() => (values.category = chip)}
                  >
                    {chip}
                  </button>
                {/each}
              </div>
            </div>

            <div class="space-y-2">
              <label for="settings-tags" class="block text-[12px] font-bold text-ink">
                Search tags
              </label>
              <TagInput
                id="settings-tags"
                name="tags"
                bind:tags={values.tags}
                max={EVENT_LIMITS.tagsMax}
                maxLength={EVENT_LIMITS.tagLength}
              />
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-[11px] font-semibold text-ink-secondary">Suggested:</span>
                {#each SUGGESTED_TAGS as suggestion}
                  {@const taken = values.tags.includes(suggestion)}
                  <button
                    type="button"
                    disabled={taken || values.tags.length >= EVENT_LIMITS.tagsMax}
                    class="inline-flex h-7 cursor-pointer items-center rounded-lg border border-paper-border bg-paper px-2 text-[11.5px] font-semibold text-ink-body hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
                    on:click={() => addSuggested(suggestion)}
                  >
                    + {suggestion}
                  </button>
                {/each}
              </div>
            </div>
          </div>
        </section>

        <!-- Public & Social -->
        <section
          class="border-b border-paper-border lg:rounded-[24px] lg:border lg:border-paper-border lg:bg-paper lg:p-6 lg:shadow-public-card"
        >
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3.5 py-3 text-left lg:hidden {activeSection === 'links'
              ? 'bg-brand-faint'
              : 'bg-paper'}"
            on:click={() => (activeSection = "links")}
            aria-expanded={activeSection === "links"}
          >
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Link2 class="h-4 w-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-bold text-ink">Public & Social Links</span>
            </span>
            <span
              class="shrink-0 rounded-md bg-paper-cream px-2 py-0.5 text-[10.5px] font-bold text-ink-body"
            >
              {filledLinks} / 4 added
            </span>
            <ChevronDown
              class="h-4 w-4 shrink-0 text-ink-muted transition-transform {activeSection === 'links'
                ? 'rotate-180'
                : ''}"
              aria-hidden="true"
            />
          </button>

          <div class="mb-4 hidden items-start gap-2.5 lg:flex">
            <span
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Link2 class="h-4 w-4" />
            </span>
            <div class="min-w-0">
              <h2 class="m-0 font-display text-[15px] font-extrabold text-ink">Public & Social Links</h2>
              <p class="m-0 mt-0.5 text-[12px] leading-snug text-ink-secondary">
                Shown on your public event page · https:// added automatically
              </p>
            </div>
          </div>

          <div
            class="px-3.5 pb-4 pt-1 lg:p-0 {activeSection === 'links' ? '' : 'max-lg:hidden'}"
          >
            <div
              class="overflow-hidden rounded-[13px] border border-paper-border divide-y divide-paper-border lg:grid lg:grid-cols-2 lg:gap-3.5 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0"
            >
              <div
                class="flex items-center gap-2 px-3 py-2.5 lg:flex-col lg:items-stretch lg:gap-1.5 lg:px-0 lg:py-0"
              >
                <label
                  for="settings-website"
                  class="flex shrink-0 items-center gap-1.5 text-[12px] font-bold text-ink lg:w-full"
                >
                  <Globe class="hidden h-3.5 w-3.5 text-ink-secondary lg:inline" aria-hidden="true" />
                  Website
                </label>
                <input
                  id="settings-website"
                  name="website"
                  type="text"
                  inputmode="url"
                  maxlength={EVENT_LIMITS.url}
                  placeholder="freetownfest.com"
                  bind:value={values.website}
                  class="min-w-0 flex-1 border-0 bg-transparent text-right text-[12px] font-semibold text-ink outline-none placeholder:text-ink-muted focus:ring-0 lg:h-[42px] lg:rounded-xl lg:border lg:border-paper-border lg:bg-paper-cream lg:px-3 lg:text-left lg:text-[13px] lg:focus:border-brand lg:focus:bg-paper"
                />
              </div>

              <div
                class="flex items-center gap-2 px-3 py-2.5 lg:flex-col lg:items-stretch lg:gap-1.5 lg:px-0 lg:py-0"
              >
                <label
                  for="settings-instagram"
                  class="flex shrink-0 items-center gap-1.5 text-[12px] font-bold text-ink lg:w-full"
                >
                  <Instagram class="hidden h-3.5 w-3.5 text-ink-secondary lg:inline" aria-hidden="true" />
                  Instagram
                </label>
                <input
                  id="settings-instagram"
                  name="instagram"
                  type="text"
                  inputmode="url"
                  maxlength={EVENT_LIMITS.url}
                  placeholder="instagram.com/…"
                  bind:value={values.instagram}
                  class="min-w-0 flex-1 border-0 bg-transparent text-right text-[12px] font-semibold text-ink outline-none placeholder:text-ink-muted focus:ring-0 lg:h-[42px] lg:rounded-xl lg:border lg:border-paper-border lg:bg-paper-cream lg:px-3 lg:text-left lg:text-[13px] lg:focus:border-brand lg:focus:bg-paper"
                />
              </div>

              <div
                class="flex items-center gap-2 px-3 py-2.5 lg:flex-col lg:items-stretch lg:gap-1.5 lg:px-0 lg:py-0"
              >
                <label
                  for="settings-facebook"
                  class="flex shrink-0 items-center gap-1.5 text-[12px] font-bold text-ink lg:w-full"
                >
                  <Facebook class="hidden h-3.5 w-3.5 text-ink-secondary lg:inline" aria-hidden="true" />
                  Facebook
                </label>
                <input
                  id="settings-facebook"
                  name="facebook"
                  type="text"
                  inputmode="url"
                  maxlength={EVENT_LIMITS.url}
                  placeholder="facebook.com/…"
                  bind:value={values.facebook}
                  class="min-w-0 flex-1 border-0 bg-transparent text-right text-[12px] font-semibold text-ink outline-none placeholder:text-ink-muted focus:ring-0 lg:h-[42px] lg:rounded-xl lg:border lg:border-paper-border lg:bg-paper-cream lg:px-3 lg:text-left lg:text-[13px] lg:focus:border-brand lg:focus:bg-paper"
                />
              </div>

              <div
                class="flex items-center gap-2 px-3 py-2.5 lg:flex-col lg:items-stretch lg:gap-1.5 lg:px-0 lg:py-0"
              >
                <label
                  for="settings-twitter"
                  class="flex shrink-0 items-center gap-1.5 text-[12px] font-bold text-ink lg:w-full"
                >
                  <AtSign class="hidden h-3.5 w-3.5 text-ink-secondary lg:inline" aria-hidden="true" />
                  Twitter / X
                </label>
                <input
                  id="settings-twitter"
                  name="twitter"
                  type="text"
                  inputmode="url"
                  maxlength={EVENT_LIMITS.url}
                  placeholder="x.com/…"
                  bind:value={values.twitter}
                  class="min-w-0 flex-1 border-0 bg-transparent text-right text-[12px] font-semibold text-ink outline-none placeholder:text-ink-muted focus:ring-0 lg:h-[42px] lg:rounded-xl lg:border lg:border-paper-border lg:bg-paper-cream lg:px-3 lg:text-left lg:text-[13px] lg:focus:border-brand lg:focus:bg-paper"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      <div class="lg:col-span-5 lg:space-y-5">
        <!-- Max tickets -->
        <section
          class="border-b border-paper-border lg:rounded-[24px] lg:border lg:border-paper-border lg:bg-paper lg:p-6 lg:shadow-public-card"
        >
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3.5 py-3 text-left lg:hidden {activeSection === 'max'
              ? 'bg-brand-faint'
              : 'bg-paper'}"
            on:click={() => (activeSection = "max")}
            aria-expanded={activeSection === "max"}
          >
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Ticket class="h-4 w-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-bold text-ink">Max Tickets Per Order</span>
            </span>
            <span
              class="shrink-0 rounded-md bg-brand-soft px-2 py-0.5 text-[10.5px] font-bold text-brand"
            >
              {maxNum} / order
            </span>
            <ChevronDown
              class="h-4 w-4 shrink-0 text-ink-muted transition-transform {activeSection === 'max'
                ? 'rotate-180'
                : ''}"
              aria-hidden="true"
            />
          </button>

          <div class="mb-4 hidden items-start gap-2.5 lg:flex">
            <span
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Ticket class="h-4 w-4" />
            </span>
            <div class="min-w-0">
              <h2 class="m-0 font-display text-[15px] font-extrabold text-ink">
                Max Tickets Per Order
              </h2>
              <p class="m-0 mt-0.5 text-[12px] leading-snug text-ink-secondary">
                Per ticket type · Applies to free tickets (paid checkout is 1 per order)
              </p>
            </div>
          </div>

          <div
            class="px-3.5 pb-4 pt-1 lg:p-0 {activeSection === 'max' ? '' : 'max-lg:hidden'}"
          >
            <div
              class="space-y-2.5 rounded-2xl border border-paper-border bg-paper-cream p-3"
            >
              <div class="flex items-center justify-between gap-3">
                <span class="text-[12px] font-bold text-ink">Max per type</span>
                <div
                  class="inline-flex items-center gap-1 rounded-xl border border-paper-border bg-paper p-1"
                >
                  <button
                    type="button"
                    class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-ink hover:bg-paper-cream disabled:opacity-40"
                    aria-label="Decrease max per order"
                    disabled={maxNum <= 1}
                    on:click={() => bumpMax(-1)}
                  >
                    <Minus class="h-4 w-4" />
                  </button>
                  <input
                    id="settings-max-per-order"
                    name="maxPerOrder"
                    type="number"
                    min={1}
                    max={EVENT_LIMITS.maxPerOrderMax}
                    step={1}
                    value={values.maxPerOrder}
                    on:input={onMaxInput}
                    on:blur={onMaxBlur}
                    class="h-8 w-10 border-0 bg-transparent text-center text-[13px] font-extrabold tabular-nums text-ink outline-none focus:ring-0"
                  />
                  <button
                    type="button"
                    class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-ink hover:bg-paper-cream disabled:opacity-40"
                    aria-label="Increase max per order"
                    disabled={maxNum >= EVENT_LIMITS.maxPerOrderMax}
                    on:click={() => bumpMax(1)}
                  >
                    <Plus class="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-5 gap-1.5">
                {#each MAX_PRESETS as preset}
                  <button
                    type="button"
                    class="h-8 cursor-pointer rounded-lg border-0 text-[12px] font-bold {maxNum === preset
                      ? 'bg-ink text-white'
                      : 'bg-paper text-ink-body hover:bg-paper'}"
                    on:click={() => setMax(preset)}
                  >
                    {preset}
                  </button>
                {/each}
              </div>
            </div>
          </div>
        </section>

        <!-- Contact email -->
        <section
          class="border-b border-paper-border lg:rounded-[24px] lg:border lg:border-paper-border lg:bg-paper lg:p-6 lg:shadow-public-card"
        >
          <button
            type="button"
            class="flex w-full items-center gap-2.5 px-3.5 py-3 text-left lg:hidden {activeSection === 'contact'
              ? 'bg-brand-faint'
              : 'bg-paper'}"
            on:click={() => (activeSection = "contact")}
            aria-expanded={activeSection === "contact"}
          >
            <span
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Mail class="h-4 w-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-bold text-ink">Attendee Contact Email</span>
            </span>
            <span
              class="shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-bold {emailSet
                ? 'bg-brand-soft text-brand'
                : 'bg-paper-cream text-ink-body'}"
            >
              {emailSet ? "Added" : "Not set"}
            </span>
            <ChevronDown
              class="h-4 w-4 shrink-0 text-ink-muted transition-transform {activeSection === 'contact'
                ? 'rotate-180'
                : ''}"
              aria-hidden="true"
            />
          </button>

          <div class="mb-3.5 hidden items-start gap-2.5 lg:flex">
            <span
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand"
              aria-hidden="true"
            >
              <Mail class="h-4 w-4" />
            </span>
            <div class="min-w-0">
              <h2 class="m-0 font-display text-[15px] font-extrabold text-ink">
                Attendee Contact Email
              </h2>
              <p class="m-0 mt-0.5 text-[12px] leading-snug text-ink-secondary">
                Where ticket holders can reach your team with questions
              </p>
            </div>
          </div>

          <div
            class="px-3.5 pb-4 pt-1 lg:p-0 {activeSection === 'contact' ? '' : 'max-lg:hidden'}"
          >
            <div class="relative">
              <Mail
                class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="settings-email"
                name="contact_email"
                type="email"
                maxlength={EVENT_LIMITS.email}
                placeholder="hello@freetownfest.com"
                bind:value={values.contact_email}
                class="h-[44px] w-full rounded-xl border border-paper-border bg-paper-cream pl-10 pr-3.5 text-[13px] font-semibold text-ink outline-none placeholder:text-ink-muted focus:border-brand focus:bg-paper"
              />
            </div>
          </div>
        </section>

        <!-- Save dock -->
        <div
          class="flex items-center justify-between gap-2.5 bg-slate-public px-3.5 py-3 text-white lg:rounded-[22px] lg:p-5 lg:shadow-[0_14px_32px_-12px_rgba(11,18,32,0.45)]"
        >
          <div class="min-w-0">
            <p
              class="m-0 text-[12px] font-bold {dirty ? 'text-amber-400' : 'text-accent-green'}"
            >
              {dirty ? "Unsaved changes" : "All changes saved"}
            </p>
            <p class="m-0 mt-0.5 hidden text-[11px] text-white/55 lg:block">
              Updates apply immediately to your event page
            </p>
          </div>
          <button
            type="submit"
            disabled={saving || !dirty}
            class="h-10 shrink-0 cursor-pointer rounded-[11px] border-0 bg-brand px-4 font-display text-[13px] font-extrabold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 lg:h-11 lg:rounded-[13px] lg:px-5"
          >
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>
    </div>
  </div>

  {#if form?.error}
    <p class="m-0 mt-3 text-sm text-red-600" role="alert">{form.error}</p>
  {/if}
</form>
