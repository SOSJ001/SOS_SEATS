<script>
  // @ts-nocheck
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import FindYourTicketsForm from "$lib/components/public/FindYourTicketsForm.svelte";
  import SmsReceiptGuide from "$lib/components/public/SmsReceiptGuide.svelte";

  let form;
  let receiptOption = "provider";

  function fillSample(event) {
    form?.fillReceipt(event.detail);
  }
</script>

<ShareMeta
  title="Find your tickets"
  description="Find SOS SEATS tickets with the mobile money phone number and the Order # from your Monime receipt SMS, or the Transaction Id from your Orange Money or AfriMoney SMS."
/>

<main
  class="w-full min-w-0 px-4 py-8 sm:px-5 md:px-20 md:py-12"
  style="background-color: #FAF9F6; background-image: radial-gradient(#E3E0D8 1.15px, transparent 1.15px); background-size: 20px 20px;"
>
  <div class="mx-auto flex w-full min-w-0 max-w-[1040px] flex-col">
    <header class="mb-6">
      <div class="mb-3 hidden h-1 w-8 rounded-sm bg-brand lg:block" aria-hidden="true"></div>
      <h1 class="m-0 font-display text-[28px] font-bold leading-tight text-ink lg:text-[40px]">
        Find your tickets
      </h1>
      <p class="m-0 mt-2 max-w-[560px] text-sm text-ink-muted lg:text-base">
        Enter the phone number you paid with and the Order # from the receipt SMS sent by Monime. Orange Money and AfriMoney payers can use the Transaction Id from the wallet SMS instead.
      </p>
    </header>

    <div class="flex min-w-0 flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
      <div class="min-w-0 lg:col-span-7">
        <FindYourTicketsForm bind:this={form} bind:receiptOption />
      </div>
      <div class="min-w-0 lg:col-span-5">
        <SmsReceiptGuide {receiptOption} on:select={fillSample} />
      </div>
    </div>
  </div>
</main>
