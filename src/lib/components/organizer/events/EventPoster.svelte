<script>
  // @ts-nocheck
  /**
   * Event photo, or the title on navy when the image is missing or fails.
   */
  /** @type {string | null | undefined} */
  export let src = "";
  export let title = "";
  /** Scale the photo when a parent `group` is hovered. */
  export let zoom = false;

  let className = "";
  export { className as class };

  let failed = false;
  $: src, (failed = false);
</script>

<div class="relative overflow-hidden bg-[#0B1220] {className}">
  {#if src && !failed}
    <img
      {src}
      alt=""
      class="h-full w-full object-cover {zoom
        ? 'transition-transform duration-300 group-hover:scale-[1.03]'
        : ''}"
      on:error={() => (failed = true)}
    />
  {:else}
    <span
      class="absolute inset-0 flex items-center justify-center px-2 text-center font-display text-[11px] font-extrabold uppercase leading-tight tracking-wide text-white/35"
    >
      {title}
    </span>
  {/if}
</div>
