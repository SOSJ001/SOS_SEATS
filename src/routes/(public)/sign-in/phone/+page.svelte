<script>
  // @ts-nocheck
  import SignInScreen from "$lib/components/auth/SignInScreen.svelte";
  import ShareMeta from "$lib/components/share/ShareMeta.svelte";
  import { SIGN_IN_SHARE } from "$lib/share/meta.js";
</script>

<ShareMeta title={SIGN_IN_SHARE.title} description={SIGN_IN_SHARE.description} />

<SignInScreen method="phone" />
