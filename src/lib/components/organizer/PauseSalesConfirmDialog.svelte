<script>
  // @ts-nocheck
  /** Confirms Pause sales only after the organiser types PAUSE SALES. */
  import { createEventDispatcher } from "svelte";
  import Pause from "lucide-svelte/icons/pause";
  import AppDialog from "$lib/components/authed/AppDialog.svelte";

  export let open = false;
  export let busy = false;

  const dispatch = createEventDispatcher();
  let phrase = "";

  const confirmClass =
    "flex h-11 cursor-pointer items-center justify-center rounded-lg border-0 bg-amber-500 text-sm font-bold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50 lg:h-10";
  const cancelClass =
    "flex h-11 cursor-pointer items-center justify-center rounded-lg border border-paper-border bg-white text-sm font-bold text-ink-secondary hover:bg-paper-cream disabled:cursor-not-allowed disabled:opacity-50 lg:h-10";

  $: matches = normalizePhrase(phrase) === "pause sales";
  $: canConfirm = matches && !busy;

  $: if (!open) phrase = "";

  function normalizePhrase(value) {
    return String(value || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function close() {
    if (busy) return;
    open = false;
    phrase = "";
    dispatch("cancel");
  }

  function confirm() {
    if (!canConfirm) return;
    dispatch("confirm");
  }

  function onPhraseKeydown(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    confirm();
  }
</script>

<AppDialog
  {open}
  variant="center"
  role="alertdialog"
  labelledby="pause-sales-confirm-title"
  describedby="pause-sales-confirm-desc"
  dense
  on:close={close}
>
  <div class="flex w-full flex-col items-center gap-2 text-center">
    <div
      class="flex size-12 items-center justify-center rounded-full bg-amber-50 text-amber-800"
      aria-hidden="true"
    >
      <Pause size={22} strokeWidth={2} />
    </div>
    <div class="flex w-full flex-col items-center gap-2">
      <h2
        id="pause-sales-confirm-title"
        class="m-0 font-display text-xl font-bold text-ink lg:font-public lg:font-extrabold"
      >
        Pause sales
      </h2>
      <p id="pause-sales-confirm-desc" class="m-0 text-sm leading-[1.4] text-ink-secondary lg:leading-5">
        New purchases and private ticket issue stop until sales are resumed.
      </p>
    </div>
  </div>

  <div class="flex w-full flex-col gap-2 text-left">
    <label for="pause-sales-confirm-phrase" class="text-sm font-bold text-ink">
      Type PAUSE SALES to confirm
    </label>
    <input
      id="pause-sales-confirm-phrase"
      bind:value={phrase}
      type="text"
      autocomplete="off"
      spellcheck="false"
      data-autofocus
      disabled={busy}
      class="h-12 w-full rounded-lg border-[1.5px] border-[#c7bfb8] bg-white px-4 text-base text-ink shadow-[inset_0px_1px_2px_rgba(0,0,0,0.04)] focus:border-brand focus:outline-none focus:ring-0 disabled:opacity-60 lg:h-10 lg:text-sm"
      on:keydown={onPhraseKeydown}
    />
  </div>

  <div class="flex w-full flex-col gap-2.5 lg:hidden">
    <button type="button" class="{confirmClass} w-full" disabled={!canConfirm} on:click={confirm}>
      Pause sales
    </button>
    <button type="button" class="{cancelClass} w-full" disabled={busy} on:click={close}>
      Cancel
    </button>
  </div>

  <div class="hidden w-full gap-3 lg:flex">
    <button type="button" class="{cancelClass} w-28 shrink-0" disabled={busy} on:click={close}>
      Cancel
    </button>
    <button
      type="button"
      class="{confirmClass} min-w-0 flex-1 px-3"
      disabled={!canConfirm}
      on:click={confirm}
    >
      Pause sales
    </button>
  </div>
</AppDialog>
