<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import PlayerScore from './PlayerScore.svelte'
  import { createMatchStatsQuery, statsKeys, voteMvp } from './queries'

  const { matchId }: { matchId: string } = $props()
  const queryClient = useQueryClient()
  const stats = createMatchStatsQuery(() => matchId)
  const vote = createMutation(() => ({
    mutationFn: (participantId: string) => voteMvp(matchId, participantId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: statsKeys.all }),
  }))

  const data = $derived(stats.data)
  const winners = $derived(
    data?.players.filter((p) => data.voting.winners.includes(p.participantId)) ?? [],
  )
  /** Nothing to show before there is something to record, vote or read. */
  const visible = $derived(
    data !== undefined &&
      data.players.length > 0 &&
      (data.canRecord ||
        data.voting.state !== 'NOT_OPEN' ||
        data.players.some((p) => p.goals + p.assists > 0)),
  )
</script>

{#if data && visible}
  <section class="mt-8" aria-labelledby="match-stats">
    <h2 id="match-stats" class="mb-3 text-lg font-semibold">Goles y MVP</h2>

    {#if winners.length > 0}
      <p class="mb-3 rounded-lg bg-sage p-3 font-semibold">
        🏆 MVP: {winners.map((p) => p.name).join(' y ')}
      </p>
    {/if}
    <p class="mb-3 text-sm text-muted">
      {#if data.voting.state === 'NOT_OPEN'}
        La votación al MVP abre al terminar el partido: {formatDateTime(data.voting.opensAt)}
      {:else if data.voting.state === 'OPEN'}
        Votos: {data.voting.votes} · {data.voting.canVote
          ? 'puedes cambiar tu voto'
          : 'votan quienes jugaron'}
        · cierra el {formatDateTime(data.voting.closesAt)}
      {:else}
        Votación cerrada. Votos: {data.voting.votes}.
      {/if}
    </p>
    {#if vote.error}<Alert tone="danger">{apiErrorMessage(vote.error)}</Alert>{/if}

    <ul class="divide-y divide-line rounded-lg border border-line bg-surface">
      {#each data.players as player (player.participantId)}
        <li class="flex flex-wrap items-center justify-between gap-3 p-3">
          <span>
            <span class="block font-medium">{player.name}{player.isSelf ? ' (tú)' : ''}</span>
            {#if !data.canRecord}
              <span class="block text-sm text-muted">
                Goles: {player.goals} · Asistencias: {player.assists}
              </span>
            {/if}
          </span>
          {#if player.canVoteFor}
            {@const chosen = data.voting.myVote === player.participantId}
            <Button
              variant={chosen ? 'primary' : 'secondary'}
              aria-pressed={chosen}
              aria-label="Votar por {player.name} como MVP"
              disabled={vote.isPending}
              onclick={() => {
                vote.mutate(player.participantId)
              }}
            >
              {chosen ? '★ Tu voto' : 'Votar MVP'}
            </Button>
          {/if}
          {#if data.canRecord}<PlayerScore {matchId} {player} />{/if}
        </li>
      {/each}
    </ul>
  </section>
{:else if stats.isError}
  <div class="mt-8"><QueryState query={stats} /></div>
{/if}
