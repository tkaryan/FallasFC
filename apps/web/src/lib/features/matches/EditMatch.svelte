<script lang="ts">
  import { resolve } from '$app/paths'
  import { Alert, QueryState } from '#lib/components/index.js'
  import MatchForm from './MatchForm.svelte'
  import { createMatchQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const match = createMatchQuery(() => matchId)
</script>

<a class="underline" href={resolve('/(app)/matches/[matchId]', { matchId })}>Volver al partido</a>
<h1 class="mt-2 mb-6 text-2xl font-bold">
  {match.data?.status === 'FINISHED' ? 'Ajustar costos' : 'Editar partido'}
</h1>

{#if match.data && !match.data.viewer.canManage}
  <Alert tone="danger">Solo los administradores pueden editar el partido.</Alert>
{:else if match.data?.status === 'CANCELLED'}
  <Alert tone="danger">Un partido cancelado no se puede cambiar.</Alert>
{:else if match.data}
  <MatchForm teamId={match.data.teamId} match={match.data} />
{:else}
  <QueryState query={match} />
{/if}
