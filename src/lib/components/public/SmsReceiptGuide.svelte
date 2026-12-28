<script>
  // @ts-nocheck
  /** Sample SMS receipts. The provider tab shows Orange Money and AfriMoney; Monime SMS shows the Monime receipt. */
  import { createEventDispatcher, onMount } from "svelte";
  import { slide } from "svelte/transition";
  import { cubicOut } from "svelte/easing";

  /** @type {"provider" | "monime"} */
  export let receiptOption = "provider";

  const dispatch = createEventDispatcher();

  const samples = {
    orange_money: {
      field: "orange_money",
      sender: "Orange Money",
      id: "MP261228.0000.A00000",
      title: "Transaction Id",
      lines: [
        "MP261228.0000.A00000 You have",
        "sent to EXAMPLE MERCHANT transaction",
        "amount of XX.XX Leones,charges:",
        "X.XX, GST X.XX. Your new",
        "balance is XX.XX Leones.",
      ],
    },
    afrimoney: {
      field: "afrimoney",
      sender: "AfriMoney",
      id: "MP261228.0000.A00000",
      lines: [
        "Merchant payment successful done",
        "for Monime Space.",
        "TID:MP261228.0000.A00000",
        "Amount:X.XX NLE. New balance: XX.XX",
        "NLE, service charge:X.XX NLE.",
        "Thank you for using Afrimoney.",
      ],
    },
    monime: {
      field: "monime",
      sender: "Monime",
      id: "ABCD-EFGH-IJKL",
      merchantLine: "SLE XX.XX IRO SOS SEATS",
      refLines: [
        "sos_seats_example_00000000-0000-",
        "0000-0000-",
        "000000000000_000000000000",
      ],
      dateLine: "01 Jan 2026 12:00",
      receiptUrl: "https://r.monime.io/ABCDEFGHIJKL",
    },
  };

  let reduceMotion = false;

  onMount(() => {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  $: orange = samples.orange_money;
  $: afrimoney = samples.afrimoney;
  $: monime = samples.monime;

  function choose(sample) {
    dispatch("select", { id: sample.id, field: sample.field });
  }
</script>

<aside class="overflow-hidden rounded-2xl bg-black p-4 text-white shadow-public-card">
  <div class="flex flex-col gap-4">
    <p class="m-0 text-center text-[12px] text-white/70">12:00</p>

    {#if receiptOption === "provider"}
      <div
        class="flex flex-col items-start gap-1"
        transition:slide={{ duration: reduceMotion ? 0 : 280, easing: cubicOut }}
      >
        <p class="m-0 text-[11px] font-semibold uppercase tracking-wide text-white/60">
          From: {orange.sender}
        </p>
        <div class="relative max-w-full rounded-2xl rounded-bl-sm bg-[#3a3a3c] px-3 py-2 text-[13px] leading-5 text-white sm:max-w-[92%]">
          <p class="m-0 font-semibold">{orange.title}</p>
          <p class="m-0 mt-1">
            <button
              type="button"
              class="font-mono font-semibold text-white underline decoration-white/40 underline-offset-2"
              on:click={() => choose(orange)}
            >
              {orange.id}
            </button>
            {orange.lines[0].slice(orange.id.length)}
          </p>
          {#each orange.lines.slice(1) as line}
            <p class="m-0">{line}</p>
          {/each}
        </div>
      </div>

      <div
        class="flex flex-col items-start gap-1"
        transition:slide={{ duration: reduceMotion ? 0 : 280, easing: cubicOut }}
      >
        <p class="m-0 text-[11px] font-semibold uppercase tracking-wide text-white/60">
          From: {afrimoney.sender}
        </p>
        <div class="relative max-w-full rounded-2xl rounded-bl-sm bg-[#3a3a3c] px-3 py-2 text-[13px] leading-5 text-white sm:max-w-[92%]">
          <p class="m-0">{afrimoney.lines[0]}</p>
          <p class="m-0">{afrimoney.lines[1]}</p>
          <p class="m-0">
            TID:
            <button
              type="button"
              class="font-mono font-semibold text-white underline decoration-white/40 underline-offset-2"
              on:click={() => choose(afrimoney)}
            >
              {afrimoney.id}
            </button>
          </p>
          {#each afrimoney.lines.slice(3) as line}
            <p class="m-0">{line}</p>
          {/each}
        </div>
      </div>
    {/if}

    {#if receiptOption === "monime"}
      <div
        class="flex flex-col items-start gap-1"
        transition:slide={{ duration: reduceMotion ? 0 : 280, easing: cubicOut }}
      >
        <p class="m-0 text-[11px] font-semibold uppercase tracking-wide text-white/60">
          From: {monime.sender}
        </p>
        <div class="relative max-w-full rounded-2xl rounded-bl-sm bg-[#3a3a3c] px-3 py-2 text-[13px] leading-5 text-white sm:max-w-[92%]">
          <p class="m-0">{monime.merchantLine}</p>
          <p class="m-0">
            Order #:
            <button
              type="button"
              class="font-mono font-semibold text-white underline decoration-white/40 underline-offset-2"
              on:click={() => choose(monime)}
            >
              {monime.id}
            </button>
          </p>
          <p class="m-0">Ref. #:</p>
          {#each monime.refLines as line}
            <p class="m-0 break-all font-mono">{line}</p>
          {/each}
          <p class="m-0">{monime.dateLine}</p>
          <p class="m-0 mt-3 break-all text-[#6cb6ff] underline">{monime.receiptUrl}</p>
        </div>
        <p class="m-0 mt-1 text-[12px] text-white/70">
          Look for the SMS from Monime and enter its Order #, not the Ref. #.
        </p>
      </div>
    {/if}
  </div>
</aside>
