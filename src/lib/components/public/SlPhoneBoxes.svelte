<script>
  // @ts-nocheck
  /** Eight Sierra Leone digit boxes, grouped 2 • 3 • 3 after a +232 badge. */
  export let value = "";
  export let id = "find-tickets-phone";

  const groups = [
    [0, 1],
    [2, 3, 4],
    [5, 6, 7],
  ];

  let digits = Array(8).fill("");
  let inputs = [];

  $: syncFromValue(value);

  function localDigits(raw) {
    let next = String(raw || "").replace(/\D/g, "");
    if (next.startsWith("232")) next = next.slice(3);
    if (next.startsWith("0")) next = next.slice(1);
    return next.slice(0, 8);
  }

  function syncFromValue(raw) {
    const next = localDigits(raw).split("");
    const filled = Array.from({ length: 8 }, (_, i) => next[i] || "");
    if (filled.join("") !== digits.join("")) digits = filled;
  }

  function publish() {
    const joined = digits.join("");
    value = joined.length === 8 ? `+232${joined}` : joined;
  }

  function focusBox(index) {
    const el = inputs[index];
    if (el) el.focus();
  }

  function fillFrom(index, raw) {
    const chars = localDigits(raw).split("");
    if (!chars.length) return;
    const next = [...digits];
    let cursor = index;
    for (const char of chars) {
      if (cursor > 7) break;
      next[cursor] = char;
      cursor += 1;
    }
    digits = next;
    publish();
    focusBox(Math.min(cursor, 7));
  }

  function onInput(index, event) {
    const raw = event.currentTarget.value;
    if (raw.length > 1) {
      fillFrom(index, raw);
      return;
    }
    const char = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = char;
    digits = next;
    publish();
    if (char && index < 7) focusBox(index + 1);
  }

  function onKeydown(index, event) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      digits = next;
      publish();
      focusBox(index - 1);
    }
  }

  function onPaste(index, event) {
    event.preventDefault();
    fillFrom(index, event.clipboardData?.getData("text") || "");
  }
</script>

<div class="flex w-full min-w-0 items-center gap-1 sm:gap-2">
  <span
    class="inline-flex h-10 shrink-0 items-center rounded-lg border border-paper-border bg-paper px-1.5 text-[12px] font-semibold text-ink sm:h-11 sm:rounded-xl sm:px-3 sm:text-[13px]"
  >
    +232
  </span>
  <div class="flex min-w-0 flex-1 flex-nowrap items-center gap-0.5 sm:gap-1">
    {#each groups as group, groupIndex}
      {#if groupIndex > 0}
        <span class="shrink-0 text-[11px] font-semibold text-ink-muted sm:text-[13px]" aria-hidden="true">•</span>
      {/if}
      {#each group as boxIndex}
        <input
          bind:this={inputs[boxIndex]}
          id={boxIndex === 0 ? id : `${id}-${boxIndex + 1}`}
          class="h-10 w-0 min-w-0 flex-1 rounded-lg border border-paper-border bg-paper p-0 text-center text-[16px] font-semibold text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 sm:h-11 sm:rounded-xl"
          type="text"
          inputmode="numeric"
          size="1"
          maxlength="1"
          autocomplete={boxIndex === 0 ? "tel" : "off"}
          aria-label={`Phone digit ${boxIndex + 1}`}
          value={digits[boxIndex]}
          on:input={(event) => onInput(boxIndex, event)}
          on:keydown={(event) => onKeydown(boxIndex, event)}
          on:paste={(event) => onPaste(boxIndex, event)}
        />
      {/each}
    {/each}
  </div>
</div>
