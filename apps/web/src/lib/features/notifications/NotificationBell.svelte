<script lang="ts">
  import { page } from '$app/state'
  import { resolve } from '$app/paths'
  import { Dropdown } from '#lib/components/index.js'
  import { session } from '../auth/index.js'
  import NotificationList from './NotificationList.svelte'
  import { createUnreadQuery } from './queries'

  const unread = createUnreadQuery(() => session.status === 'authenticated')
  const count = $derived(unread.data?.count ?? 0)
</script>

<Dropdown
  label={count > 0 ? `Avisos, ${String(count)} sin leer` : 'Avisos'}
  triggerClass={[
    'relative flex size-11 items-center justify-center border-b-4 pt-1 hover:border-pitch focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-card',
    page.route.id === '/(app)/notifications' ? 'border-card' : 'border-transparent',
  ]}
  panelClass="w-96 p-3"
>
  {#snippet trigger()}
    <svg
      class="size-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M6 10a6 6 0 0 1 12 0v4l2 3H4l2-3zM10 20h4" />
    </svg>
    {#if count > 0}
      <span
        class="absolute top-0.5 right-0 min-w-5 rounded-full bg-card px-1 text-center font-sans text-xs leading-5 font-bold text-ink"
      >
        {count > 9 ? '9+' : count}
      </span>
    {/if}
  {/snippet}
  {#snippet children(close: () => void)}
    <div class="-mr-2 max-h-[min(28rem,65dvh)] overflow-y-auto overscroll-contain pr-2">
      <NotificationList onnavigate={close}>
        {#snippet heading()}
          <h2 class="font-poster text-2xl font-extrabold text-pitch uppercase italic">Avisos</h2>
        {/snippet}
      </NotificationList>
    </div>
    <a
      class="mt-2 flex min-h-11 items-center justify-center font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-pitch"
      href={resolve('/(app)/notifications')}
      onclick={close}
    >
      Ver todos los avisos
    </a>
  {/snippet}
</Dropdown>
