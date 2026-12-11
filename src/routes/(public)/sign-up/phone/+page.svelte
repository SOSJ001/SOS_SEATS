<script>
  // @ts-nocheck
  import SignUpScreen from "$lib/components/auth/SignUpScreen.svelte";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { SIGN_UP_SHARE } from "$lib/share/meta.js";
</script>

<ShareMeta title={SIGN_UP_SHARE.title} description={SIGN_UP_SHARE.description} />

<SignUpScreen method="phone" />
