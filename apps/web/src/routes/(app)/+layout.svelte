<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { session } from '#lib/features/auth/index.js'
  import type { LayoutProps } from './$types'

  const { children }: LayoutProps = $props()

  // Only a convenience: the API is what protects the data.
  $effect(() => {
    if (session.status === 'anonymous') void goto(resolve('/(auth)/sign-in'), { replace: true })
  })
</script>

{#if session.status === 'authenticated'}
  {@render children()}
{:else}
  <p class="text-muted" role="status">Comprobando tu sesión…</p>
{/if}
