<script lang="ts">
  import '../app.css'
  import { browser } from '$app/env'
  import { resolve } from '$app/paths'
  import favicon from '#lib/assets/favicon.svg'
  import { session } from '#lib/features/auth/index.js'
  import { NotificationLink } from '#lib/features/notifications/index.js'
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
  import { onMount } from 'svelte'
  import type { LayoutProps } from './$types'

  const { children }: LayoutProps = $props()

  // Queries run in the browser only; the server renders their loading state.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { enabled: browser, retry: 1 } },
  })

  // Drop cached data when the user changes, so an account never sees another one's.
  onMount(() =>
    session.start(() => {
      queryClient.clear()
    }),
  )
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
</svelte:head>

<QueryClientProvider client={queryClient}>
  <header class="bg-pitch text-white">
    <nav
      class="mx-auto flex max-w-md items-center justify-between px-4 py-3"
      aria-label="Principal"
    >
      <a class="text-lg font-bold" href={resolve('/')}>Fallas FC</a>
      {#if session.status === 'authenticated'}
        <span class="flex gap-4">
          <NotificationLink />
          <a class="underline" href={resolve('/(app)/profile')}>Mi perfil</a>
        </span>
      {:else if session.status === 'anonymous'}
        <a class="underline" href={resolve('/(auth)/sign-in')}>Ingresar</a>
      {/if}
    </nav>
  </header>
  <main class="mx-auto max-w-md px-4 py-6">
    {@render children()}
  </main>
</QueryClientProvider>
