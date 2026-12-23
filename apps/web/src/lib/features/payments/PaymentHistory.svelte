<script lang="ts">
  import { QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import { PAYMENT_STATUS_LABELS } from './labels'
  import { createHistoryQuery } from './queries'

  const { matchId, paymentId }: { matchId: string; paymentId: string } = $props()
  const history = createHistoryQuery(
    () => matchId,
    () => paymentId,
  )
</script>

{#if history.data}
  <ol class="mt-2 text-sm text-muted">
    {#each history.data as entry (entry.createdAt)}
      <li>
        {formatDateTime(entry.createdAt)} · {PAYMENT_STATUS_LABELS[entry.newStatus]}
        {entry.actorName ? `· ${entry.actorName}` : ''}
      </li>
    {/each}
  </ol>
{:else}
  <QueryState query={history} />
{/if}
