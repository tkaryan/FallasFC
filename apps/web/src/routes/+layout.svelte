<script lang="ts">
  import '../app.css'
  import { browser } from '$app/env'
  import { page } from '$app/state'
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
      class="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8"
      aria-label="Principal"
    >
      <a class="font-poster text-xl font-extrabold tracking-tight italic" href={resolve('/')}>
        Fallas FC
      </a>
      {#if session.status === 'authenticated'}
        <span class="flex flex-wrap justify-end gap-x-4 gap-y-1">
          <a class="underline" href={resolve('/(app)/player')}>Mi jugador</a>
          <NotificationLink />
          <a class="underline" href={resolve('/(app)/profile')}>Mi perfil</a>
        </span>
      {:else if session.status === 'anonymous'}
        <a class="underline" href={resolve('/(auth)/sign-in')}>Ingresar</a>
      {/if}
    </nav>
  </header>
  <main
    class={[
      'mx-auto px-4 py-6 sm:px-8 sm:py-10',
      page.route.id === '/' || page.route.id === '/(app)/matches/[matchId]'
        ? 'max-w-6xl'
        : 'max-w-2xl',
    ]}
  >
    {@render children()}
  </main>
</QueryClientProvider>
