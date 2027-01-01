<script lang="ts">
  import { QueryState } from '#lib/components/index.js'
  import { soles } from './labels'
  import { createSummaryQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const summary = createSummaryQuery(() => matchId)
</script>

{#if summary.data}
  <dl
    class="grid grid-cols-3 gap-x-3 gap-y-1 rounded-lg border border-line bg-surface px-3 py-2 lg:grid-cols-6"
  >
    {#each [['Esperado', summary.data.expected], ['Confirmado', summary.data.confirmed], ['En revisión', summary.data.inReview], ['Pendiente', summary.data.pending], ['Cancha', summary.data.reservationCost], ['Saldo', summary.data.balance]] as [label, amount] (label)}
      <div>
        <dt class="text-sm text-muted">{label}</dt>
        <dd class="font-poster text-lg leading-tight font-bold">{soles(amount ?? '')}</dd>
      </div>
    {/each}
  </dl>
{:else}
  <QueryState query={summary} />
{/if}
