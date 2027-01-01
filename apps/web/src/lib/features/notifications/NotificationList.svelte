<script lang="ts">
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, ConfirmButton, QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import type { Notification } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import type { Snippet } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import {
    createNotificationsQuery,
    markAllRead,
    notificationKeys,
    removeNotification,
    removeReadNotifications,
  } from './queries'

  interface Props {
    /** Title, next to the button that removes them all. */
    heading: Snippet
    /** When leaving through a notice, for example to close what contains the list. */
    onnavigate?: () => void
  }

  const { heading, onnavigate }: Props = $props()
  const queryClient = useQueryClient()
  const notifications = createNotificationsQuery()
  const refresh = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all })

  const read = createMutation(() => ({ mutationFn: markAllRead, onSettled: refresh }))
  const removal = createMutation(() => ({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSettled: refresh,
  }))

  // Seeing them marks them as read. They stay highlighted until the list is closed.
  const fresh = new SvelteSet<string>()
  $effect(() => {
    const unseen = notifications.data?.filter(({ id, readAt }) => !readAt && !fresh.has(id)) ?? []
    if (unseen.length === 0) return
    for (const { id } of unseen) fresh.add(id)
    read.mutate()
  })

  let list = $state<HTMLElement>()
  function remove(id: string) {
    removal.mutate(() => removeNotification(id))
    // The button is about to disappear with its row.
    list?.focus()
  }
</script>

<div class="sticky top-0 z-10 flex min-h-11 items-center justify-between gap-3 bg-canvas pb-3">
  {@render heading()}
  {#if notifications.data && notifications.data.length > 0}
    <ConfirmButton
      label="Eliminar todos"
      describe="Eliminar todos los avisos"
      size="sm"
      disabled={read.isPending || removal.isPending}
      onconfirm={() => {
        removal.mutate(removeReadNotifications)
      }}
    />
  {/if}
</div>

{#if removal.error}
  <div class="mb-3"><Alert tone="danger">{apiErrorMessage(removal.error)}</Alert></div>
{/if}
{#if read.error}
  <div class="mb-3 space-y-2">
    <Alert tone="danger">{apiErrorMessage(read.error)}</Alert>
    <Button
      variant="secondary"
      size="sm"
      onclick={() => {
        read.mutate()
      }}
    >
      Marcar como leídos
    </Button>
  </div>
{/if}

{#snippet content(notification: Notification)}
  <span class={['block leading-tight', fresh.has(notification.id) && 'font-semibold']}>
    {#if fresh.has(notification.id)}
      <span class="mr-1 bg-card px-1.5 font-poster text-sm font-bold">Nuevo</span>
    {/if}
    {notification.title}
  </span>
  <span class="block text-sm wrap-anywhere">{notification.body}</span>
  <span class="block text-sm text-muted">{formatDateTime(notification.createdAt)}</span>
{/snippet}

{#if notifications.data}
  {#if notifications.data.length === 0}
    <p class="text-muted" role="status">No tienes avisos.</p>
  {:else}
    <ul
      bind:this={list}
      class="divide-y divide-line rounded-lg border border-line bg-surface outline-none"
      tabindex="-1"
      aria-label="Avisos"
    >
      {#each notifications.data as notification (notification.id)}
        <li class="flex items-start gap-1 pr-1">
          {#if notification.matchId}
            <a
              class="min-w-0 flex-1 px-3 py-2 hover:bg-sage focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pitch"
              href={resolve('/(app)/matches/[matchId]', { matchId: notification.matchId })}
              onclick={() => onnavigate?.()}
            >
              {@render content(notification)}
            </a>
          {:else}
            <div class="min-w-0 flex-1 px-3 py-2">{@render content(notification)}</div>
          {/if}
          <button
            type="button"
            class="mt-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:text-danger focus-visible:outline-2 focus-visible:outline-pitch disabled:opacity-60 pointer-coarse:size-11"
            aria-label="Eliminar aviso: {notification.title}"
            disabled={removal.isPending}
            onclick={() => {
              remove(notification.id)
            }}
          >
            <svg
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
            </svg>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{:else}
  <QueryState query={notifications} />
{/if}
