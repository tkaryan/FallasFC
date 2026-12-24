<script lang="ts">
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import PushToggle from './PushToggle.svelte'
  import { createNotificationsQuery, markAllRead, markRead, notificationKeys } from './queries'

  const queryClient = useQueryClient()
  const notifications = createNotificationsQuery()

  const action = createMutation(() => ({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  }))
</script>

<h1 class="mb-4 text-2xl font-bold">Avisos</h1>
<PushToggle />
{#if action.error}<Alert tone="danger">{apiErrorMessage(action.error)}</Alert>{/if}

{#if notifications.data}
  {#if notifications.data.length === 0}
    <p class="text-muted">No tienes avisos.</p>
  {:else}
    <Button
      variant="secondary"
      disabled={action.isPending || notifications.data.every((n) => n.readAt)}
      onclick={() => {
        action.mutate(markAllRead)
      }}
    >
      Marcar todos como leídos
    </Button>
    <ul class="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
      {#each notifications.data as notification (notification.id)}
        <li class="p-3">
          <p class={notification.readAt ? '' : 'font-semibold'}>{notification.title}</p>
          <p class="text-sm">{notification.body}</p>
          <p class="text-sm text-muted">{formatDateTime(notification.createdAt)}</p>
          {#if notification.matchId}
            <a
              class="inline-flex min-h-11 items-center underline"
              href={resolve('/(app)/matches/[matchId]', { matchId: notification.matchId })}
              onclick={() => {
                if (!notification.readAt) action.mutate(() => markRead(notification.id))
              }}
            >
              Ver partido
            </a>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
{:else}
  <QueryState query={notifications} />
{/if}
