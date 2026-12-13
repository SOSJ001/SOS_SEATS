<script>
  // @ts-nocheck
  /** Chip input: Enter or comma adds a tag, x removes it. Posts one hidden `name` field per tag. */
  import X from "lucide-svelte/icons/x";

  export let id = "tags";
  export let name = "tags";
  /** @type {string[]} */
  export let tags = [];
  export let max = 10;
  export let maxLength = 30;
  export let placeholder = "Add a tag and press Enter";

  let draft = "";
  let hint = "";

  function clean(value) {
    return String(value || "")
      .replace(/^#+/, "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function addFromDraft() {
    const parts = draft.split(",").map(clean).filter(Boolean);
    draft = "";
    hint = "";
    for (const tag of parts) {
      if (tags.length >= max) {
        hint = `Up to ${max} tags`;
        break;
      }
      if (tag.length > maxLength) {
        hint = `Tags can be at most ${maxLength} characters`;
        continue;
      }
      if (!tags.includes(tag)) tags = [...tags, tag];
    }
  }

  function remove(tag) {
    tags = tags.filter((t) => t !== tag);
    hint = "";
  }

  function onKeydown(e) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addFromDraft();
    } else if (e.key === "Backspace" && !draft && tags.length) {
      remove(tags[tags.length - 1]);
    }
  }

  $: full = tags.length >= max;
</script>

<div
  class="flex min-h-[46px] w-full flex-wrap items-center gap-1.5 rounded-xl border border-paper-border bg-paper-cream p-2 focus-within:border-brand focus-within:bg-paper"
>
  {#each tags as tag (tag)}
    <span
      class="inline-flex items-center gap-1 rounded-lg bg-ink py-1 pl-2 pr-1 text-[11.5px] font-semibold text-white"
    >
      #{tag}
      <button
        type="button"
        class="flex h-4 w-4 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-white/80 hover:bg-white/15 hover:text-white"
        aria-label="Remove tag {tag}"
        on:click={() => remove(tag)}
      >
        <X class="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
      </button>
    </span>
    <input type="hidden" {name} value={tag} />
  {/each}
  <input
    {id}
    type="text"
    bind:value={draft}
    maxlength={maxLength + 1}
    disabled={full}
    placeholder={full ? "" : placeholder}
    class="min-w-[140px] flex-1 border-0 bg-transparent px-1 py-1 text-[13px] font-semibold text-ink placeholder:text-ink-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed"
    on:keydown={onKeydown}
    on:blur={addFromDraft}
  />
</div>
<p class="m-0 mt-1.5 text-[12px] text-ink-secondary">
  {hint || `${tags.length} / ${max} tags. Press Enter or comma to add.`}
</p>
