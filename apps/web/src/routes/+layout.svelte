<script lang="ts">
  import '../app.css'
  import { browser } from '$app/env'
  import { page } from '$app/state'
  import { resolve } from '$app/paths'
  import favicon from '#lib/assets/favicon.svg'
  import { session } from '#lib/features/auth/index.js'
  import { NotificationBell } from '#lib/features/notifications/index.js'
  import { AccountMenu } from '#lib/features/profile/index.js'
  import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query'
  import { onMount } from 'svelte'
  import type { LayoutProps } from './$types'

  const { children }: LayoutProps = $props()

  // Pages with panels side by side. The rest is a single column of text or a form.
  const WIDE_PAGES = ['/', '/(app)/matches/[matchId]', '/(app)/teams/[teamId]']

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
  <header class="bg-pitch-deep text-white">
    <nav
      class="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-8"
      aria-label="Principal"
    >
      <a class="py-3 font-poster text-2xl font-extrabold uppercase italic" href={resolve('/')}>
        Fallas FC
      </a>
      {#if session.status === 'authenticated'}
        <span
          class="flex items-center gap-2 font-poster text-lg [&>a]:flex [&>a]:min-h-11 [&>a]:items-center [&>a]:border-b-4 [&>a]:border-transparent [&>a]:pt-1 [&>a:hover]:border-pitch [&>a[aria-current]]:border-card"
        >
          <a
            href={resolve('/(app)/player')}
            aria-current={page.route.id === '/(app)/player' ? 'page' : undefined}
          >
            Mi jugador
          </a>
          <NotificationBell />
          <AccountMenu />
        </span>
      {:else if session.status === 'anonymous'}
        <a class="underline" href={resolve('/(auth)/sign-in')}>Ingresar</a>
      {/if}
    </nav>
  </header>
  <main
    class={[
      'mx-auto px-4 py-4 sm:px-8 sm:py-6',
      WIDE_PAGES.includes(page.route.id ?? '') ? 'max-w-6xl' : 'max-w-2xl',
    ]}
  >
    {@render children()}
  </main>
</QueryClientProvider>
