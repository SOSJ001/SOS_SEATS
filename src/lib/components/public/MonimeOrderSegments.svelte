<script>
  // @ts-nocheck
  /** Three uppercase Monime receipt Order # segments: 4, 4, then 4 characters. */
  export let value = "";
  export let id = "find-tickets-monime-order";

  const lengths = [4, 4, 4];
  let segments = ["", "", ""];
  let inputs = [];

  $: syncFromValue(value);
  $: hasValue = segments.some((segment) => segment.length > 0);

  function clean(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
  }

  function splitId(raw) {
    const text = String(raw || "").toUpperCase().trim();
    if (text.includes("-")) {
      const parts = text.split("-").map((part) => clean(part));
      return lengths.map((length, index) => (parts[index] || "").slice(0, length));
    }
    const chars = clean(text);
    return [
      chars.slice(0, 4),
      chars.slice(4, 8),
      chars.slice(8, 12),
    ];
  }

  function syncFromValue(raw) {
    const next = splitId(raw);
    if (next.join("-") !== segments.join("-")) segments = next;
  }

  function publish() {
    value = segments.some(Boolean) ? segments.join("-") : "";
  }

  function focusSegment(index) {
    const el = inputs[index];
    if (el) el.focus();
  }

  function onInput(index, event) {
    const raw = event.currentTarget.value;
    if (raw.includes("-") || clean(raw).length > lengths[index]) {
      segments = splitId(raw.includes("-") ? raw : segments.slice(0, index).join("") + raw);
      publish();
      const filled = segments.join("").length;
      focusSegment(filled >= 12 ? 2 : filled >= 8 ? 2 : filled >= 4 ? 1 : 0);
      return;
    }
    const next = [...segments];
    next[index] = clean(raw).slice(0, lengths[index]);
    segments = next;
    publish();
    if (next[index].length === lengths[index] && index < 2) focusSegment(index + 1);
  }

  function onKeydown(index, event) {
    if (event.key === "Backspace" && !segments[index] && index > 0) {
      event.preventDefault();
      focusSegment(index - 1);
    }
  }

  function onPaste(index, event) {
    event.preventDefault();
    const pasted = event.clipboardData?.getData("text") || "";
    if (pasted.includes("-") || clean(pasted).length > lengths[index]) {
      segments = splitId(pasted);
    } else {
      const next = [...segments];
      next[index] = clean(pasted).slice(0, lengths[index]);
      segments = next;
    }
    publish();
    const filled = segments.join("").length;
    focusSegment(filled >= 8 ? 2 : filled >= 4 ? 1 : index);
  }

  function clearAll() {
    segments = ["", "", ""];
    publish();
    focusSegment(0);
  }
</script>

<div class="flex w-full min-w-0 flex-col gap-2">
  <div class="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
    {#each lengths as length, index}
      {#if index > 0}
        <span class="text-[15px] font-semibold text-ink" aria-hidden="true">-</span>
      {/if}
      <input
        bind:this={inputs[index]}
        id={index === 0 ? id : `${id}-${index + 1}`}
        class="h-11 w-full min-w-0 rounded-xl border border-paper-border bg-paper px-0.5 text-center font-mono text-[12px] font-semibold uppercase tracking-tight text-ink outline-none placeholder:text-ink-muted focus:border-brand focus:ring-2 focus:ring-brand/20 sm:px-1 sm:text-[15px] sm:tracking-normal"
        type="text"
        inputmode="text"
        size="1"
        maxlength={length}
        autocomplete="off"
        spellcheck="false"
        placeholder={index === 0 ? "ABCD" : index === 1 ? "EFGH" : "IJKL"}
        aria-label={`Monime Order # part ${index + 1}`}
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
