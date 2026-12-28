<script>
  // @ts-nocheck
  /** Three uppercase mobile-money Transaction Id segments: 8, 4, then 6 characters. The first segment is fixed. */
  export let value = "";
  export let id = "find-tickets-receipt";
  export let label = "OrangeMoney Transaction ID";

  const LOCKED_FIRST = "MP261228";
  const lengths = [8, 4, 6];
  let segments = [LOCKED_FIRST, "", ""];
  let inputs = [];

  $: syncFromValue(value);
  $: hasValue = Boolean(segments[1] || segments[2]);

  function clean(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
  }

  function withMpPrefix(chars) {
    if (!chars) return "";
    if (chars.startsWith("MP")) return chars;
    if (chars === "M") return "M";
    if (chars.startsWith("M")) return `MP${chars.slice(1)}`;
    return `MP${chars}`;
  }

  function splitId(raw) {
    const chars = withMpPrefix(clean(raw));
    if (!chars || chars === "M" || chars === "MP") return [LOCKED_FIRST, "", ""];
    return [
      chars.slice(0, 8) || LOCKED_FIRST,
      chars.slice(8, 12),
      chars.slice(12, 18),
    ];
  }

  function syncFromValue(raw) {
    if (!clean(raw)) return;
    const next = splitId(raw);
    next[0] = LOCKED_FIRST;
    if (next.join(".") !== segments.join(".")) segments = next;
  }

  function publish() {
    value = segments[1] || segments[2] ? `${LOCKED_FIRST}.${segments[1]}.${segments[2]}` : "";
  }

  function focusSegment(index) {
    const el = inputs[index];
    if (el) el.focus();
  }

  function onInput(index, event) {
    if (index === 0) {
      event.currentTarget.value = LOCKED_FIRST;
      return;
    }
    const raw = event.currentTarget.value;
    if (raw.includes(".") || clean(raw).length > lengths[index]) {
      const next = splitId(raw.includes(".") ? raw : `${LOCKED_FIRST}${segments[1]}${segments[2]}${raw}`);
      segments = [LOCKED_FIRST, next[1], next[2]];
      publish();
      focusSegment(segments[2] ? 2 : 1);
      return;
    }
    const next = [...segments];
    next[0] = LOCKED_FIRST;
    next[index] = clean(raw).slice(0, lengths[index]);
    segments = next;
    publish();
    if (next[index].length === lengths[index] && index < 2) focusSegment(index + 1);
  }

  function onKeydown(index, event) {
    if (index === 0) {
      event.preventDefault();
      return;
    }
    if (event.key === "Backspace" && !segments[index] && index > 1) {
      event.preventDefault();
      focusSegment(index - 1);
    }
  }

  function onPaste(index, event) {
    event.preventDefault();
    const pasted = event.clipboardData?.getData("text") || "";
    const cleaned = clean(pasted);
    if (pasted.includes(".") || cleaned.length > lengths[index] || cleaned.startsWith("MP")) {
      const next = splitId(pasted);
      segments = [LOCKED_FIRST, next[1], next[2]];
    } else if (index > 0) {
      const next = [...segments];
      next[index] = cleaned.slice(0, lengths[index]);
      segments = next;
    }
    publish();
    focusSegment(segments[2] ? 2 : 1);
  }

  function clearAll() {
    segments = [LOCKED_FIRST, "", ""];
    publish();
    focusSegment(1);
  }
</script>

<div class="flex w-full min-w-0 flex-col gap-2">
  <div class="grid w-full min-w-0 grid-cols-[minmax(0,8fr)_auto_minmax(0,4fr)_auto_minmax(0,6fr)] items-center gap-1">
    {#each lengths as length, index}
      {#if index > 0}
        <span class="text-[15px] font-semibold text-ink" aria-hidden="true">.</span>
      {/if}
      <input
        bind:this={inputs[index]}
        id={index === 1 ? id : `${id}-${index + 1}`}
        class="h-11 w-full min-w-0 rounded-xl border border-paper-border px-0.5 text-center font-mono text-[12px] font-semibold uppercase tracking-tight outline-none sm:px-1 sm:text-[15px] sm:tracking-normal {index === 0
          ? 'cursor-default bg-[#F4F2EC] text-ink-secondary'
          : 'bg-paper text-ink placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20'}"
        type="text"
        inputmode="text"
        size="1"
        maxlength={length}
        autocomplete="off"
        spellcheck="false"
        readonly={index === 0}
        tabindex={index === 0 ? -1 : 0}
        placeholder={index === 1 ? "2137" : index === 2 ? "A73782" : ""}
        aria-label={index === 0 ? `${label} part 1, fixed` : `${label} part ${index + 1}`}
        aria-readonly={index === 0}
        value={segments[index]}
        on:input={(event) => onInput(index, event)}
        on:keydown={(event) => onKeydown(index, event)}
        on:paste={(event) => onPaste(index, event)}
      />
    {/each}
  </div>
  {#if hasValue}
    <button
      type="button"
      class="self-start text-[13px] font-semibold text-brand"
      on:click={clearAll}
    >
      Clear
    </button>
  {/if}
</div>
