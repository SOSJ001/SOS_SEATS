<script>
  // @ts-nocheck
  /**
   * Share a public event: link, social apps, and a QR code.
   */
  import { createEventDispatcher } from "svelte";
  import { toDataURL } from "qrcode";
  import { showToast } from "$lib/store";
  import X from "lucide-svelte/icons/x";
  import Copy from "lucide-svelte/icons/copy";
  import Check from "lucide-svelte/icons/check";
  import Download from "lucide-svelte/icons/download";
  import Calendar from "lucide-svelte/icons/calendar";
  import MapPin from "lucide-svelte/icons/map-pin";
  import Facebook from "lucide-svelte/icons/facebook";
  import Twitter from "lucide-svelte/icons/twitter";
  import MessageCircle from "lucide-svelte/icons/message-circle";
  import Send from "lucide-svelte/icons/send";
  import Linkedin from "lucide-svelte/icons/linkedin";
  import Mail from "lucide-svelte/icons/mail";
  import MessageSquare from "lucide-svelte/icons/message-square";

  const dispatch = createEventDispatcher();

  export let event = {};
  export let isOpen = false;

  let copied = false;
  let eventLink = "";
  let qrCodeUrl = "";

  const SOCIALS = [
    { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
    { id: "facebook", label: "Facebook", icon: Facebook },
    { id: "twitter", label: "X", icon: Twitter },
    { id: "telegram", label: "Telegram", icon: Send },
    { id: "linkedin", label: "LinkedIn", icon: Linkedin },
    { id: "sms", label: "Message", icon: MessageSquare },
    { id: "email", label: "Email", icon: Mail },
  ];

  $: {
    if (typeof window !== "undefined" && event && event.id) {
      const link = `${window.location.origin}/marketplace/eventDetails/${event.id}`;
      eventLink = link;
      renderQrCode(link);
    }
  }

  /** @param {string} link */
  async function renderQrCode(link) {
    try {
      const dataUrl = await toDataURL(link, { width: 280, margin: 1 });
      if (link === eventLink) qrCodeUrl = dataUrl;
    } catch {
      if (link === eventLink) qrCodeUrl = "";
    }
  }

  function closeModal() {
    dispatch("close");
  }

  /** @param {KeyboardEvent} e */
  function onKeydown(e) {
    if (isOpen && e.key === "Escape") closeModal();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(eventLink);
      copied = true;
      showToast("success", "Link copied", "Event link copied to clipboard.");
      setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      showToast("error", "Copy failed", "Could not copy the event link.");
    }
  }

  function shareOnSocial(platform) {
    if (!event || !event.title || !eventLink) return;

    const text = `Check out ${event.title} on SOS SEATS`;
    const url = encodeURIComponent(eventLink);
    let shareUrl = "";
    let direct = false;

    switch (platform) {
      case "facebook":
        shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}`;
        break;
      case "twitter":
        shareUrl = `https://twitter.com/intent/tweet?url=${url}&text=${encodeURIComponent(text)}`;
        break;
      case "whatsapp":
        shareUrl = `https://wa.me/?text=${encodeURIComponent(`${text} ${eventLink}`)}`;
        break;
      case "telegram":
        shareUrl = `https://t.me/share/url?url=${url}&text=${encodeURIComponent(text)}`;
        break;
      case "linkedin":
        shareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
        break;
      case "email": {
        const subject = encodeURIComponent(`Check out ${event.title} on SOS SEATS`);
        const body = encodeURIComponent(`${text}\n\n${eventLink}`);
        shareUrl = `mailto:?subject=${subject}&body=${body}`;
        direct = true;
        break;
      }
      case "sms":
        shareUrl = `sms:?body=${encodeURIComponent(`${text} ${eventLink}`)}`;
        direct = true;
        break;
    }

    if (!shareUrl) return;
    if (direct) {
      window.location.href = shareUrl;
      return;
    }
    window.open(shareUrl, "_blank", "width=600,height=400");
  }

  function downloadQRCode() {
    if (!qrCodeUrl) return;
    const link = document.createElement("a");
    link.href = qrCodeUrl;
    link.download = `qr-code-${event.title?.replace(/\s+/g, "-").toLowerCase() || "event"}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
</script>

<svelte:window on:keydown={onKeydown} />

{#if isOpen && event}
  <div class="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
    <button
      type="button"
      class="absolute inset-0 cursor-pointer border-0 bg-[#0F172A]/55"
      aria-label="Close share dialog"
      on:click={closeModal}
    ></button>

    <div
      class="relative flex max-h-[min(92vh,760px)] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[24px] border border-[#EFECE6] bg-white shadow-[0_24px_60px_-20px_rgba(15,23,42,0.35)] sm:rounded-[24px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-event-title"
    >
      <div class="flex items-center justify-between gap-3 border-b border-[#F1F5F9] px-5 py-4">
        <div class="min-w-0">
          <p class="m-0 text-[10.5px] font-bold uppercase tracking-[0.08em] text-brand">Share</p>
          <h2 id="share-event-title" class="m-0 font-display text-[18px] font-extrabold text-[#0F172A]">
            Share event
          </h2>
        </div>
        <button
          type="button"
          class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]"
          aria-label="Close"
          on:click={closeModal}
        >
          <X class="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div class="rounded-[16px] border border-[#ECE9E2] bg-[#FAF9F6] p-3.5">
          <h3 class="m-0 truncate font-display text-[16px] font-extrabold text-[#0F172A]">
            {event.title || "Event"}
          </h3>
          <p class="m-0 mt-2 flex items-center gap-1.5 text-[12.5px] text-[#64748B]">
            <Calendar class="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            <span class="truncate">{event.date || "Date not set"}</span>
          </p>
          <p class="m-0 mt-1 flex items-center gap-1.5 text-[12.5px] text-[#64748B]">
            <MapPin class="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            <span class="truncate">{event.location || "Location not set"}</span>
          </p>
        </div>

        <div class="mt-4">
          <p class="m-0 text-[10.5px] font-bold uppercase tracking-wider text-[#94A3B8]">Event link</p>
          <div class="mt-2 flex gap-2">
            <input
              type="text"
              value={eventLink}
              readonly
              aria-label="Event link"
              class="h-[42px] min-w-0 flex-1 rounded-[12px] border border-[#E2E8F0] bg-white px-3 text-[12.5px] text-[#0F172A] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
            <button
              type="button"
              class="inline-flex h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] bg-brand px-3.5 font-display text-[13px] font-bold text-white hover:brightness-95"
              on:click={copyLink}
            >
              {#if copied}
                <Check class="h-4 w-4" aria-hidden="true" />
                Copied
              {:else}
                <Copy class="h-4 w-4" aria-hidden="true" />
                Copy
              {/if}
            </button>
          </div>
        </div>

        <div class="mt-5">
          <p class="m-0 text-[10.5px] font-bold uppercase tracking-wider text-[#94A3B8]">Send with</p>
          <div class="mt-2 grid grid-cols-2 gap-2">
            {#each SOCIALS as social (social.id)}
              <button
                type="button"
                class="flex h-[42px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white px-3 text-left text-[13px] font-semibold text-[#0F172A] hover:border-[#CBD5E1] hover:bg-[#FAF9F6]"
                on:click={() => shareOnSocial(social.id)}
              >
                <svelte:component this={social.icon} class="h-4 w-4 shrink-0 text-brand" />
                {social.label}
              </button>
            {/each}
          </div>
        </div>

        <div class="mt-5 flex flex-col items-center">
          <p class="m-0 self-start text-[10.5px] font-bold uppercase tracking-wider text-[#94A3B8]">
            QR code
          </p>
          <div class="mt-2 rounded-[16px] border border-[#ECE9E2] bg-white p-3">
            {#if qrCodeUrl}
              <img src={qrCodeUrl} alt="QR code for {event.title || 'this event'}" class="h-36 w-36" />
            {:else}
              <div class="h-36 w-36" aria-hidden="true"></div>
            {/if}
          </div>
          <p class="m-0 mt-2 text-center text-[12px] text-[#64748B]">
            Scan to open the public event page.
          </p>
          <button
            type="button"
            class="mt-3 inline-flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white text-[13px] font-semibold text-[#0F172A] hover:bg-[#FAF9F6] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!qrCodeUrl}
            on:click={downloadQRCode}
          >
            <Download class="h-4 w-4" aria-hidden="true" />
            Download QR code
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}
