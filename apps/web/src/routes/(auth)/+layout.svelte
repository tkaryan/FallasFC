<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { session } from '#lib/features/auth/index.js'
  import type { LayoutProps } from './$types'

  const { children }: LayoutProps = $props()

  // These pages are for signed-out users; this also runs right after signing in.
  $effect(() => {
    if (session.status === 'authenticated') void goto(resolve('/'), { replace: true })
  })
</script>

{@render children()}
