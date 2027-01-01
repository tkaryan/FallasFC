<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, PlayerAvatar, QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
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
  const candidates = $derived(data?.players.filter((player) => player.canVoteFor) ?? [])
</script>

{#if data}
  <section class="mt-4" aria-labelledby="mvp">
    {#if data.voting.state === 'NOT_OPEN'}
      <h2 id="mvp" class="mb-3">MVP del partido</h2>
      <p>La votación abre al terminar: {formatDateTime(data.voting.opensAt)}</p>
    {:else if data.voting.state === 'CLOSED'}
      <h2 id="mvp" class="mb-3">MVP del partido</h2>
      {#if winners.length === 0}
        <p>Nadie votó en este partido.</p>
      {:else}
        <ul class="turf flex flex-wrap justify-center gap-8 p-6">
          {#each winners as winner (winner.participantId)}
            <li class="text-center">
              <PlayerAvatar avatar={winner.avatar} animated class="mx-auto h-44" />
              <p
                class="mt-3 bg-card px-4 py-1 font-poster text-2xl font-extrabold text-ink uppercase italic"
              >
                {winner.name}
              </p>
            </li>
          {/each}
        </ul>
      {/if}
      <p class="mt-3 text-muted">Votos: {data.voting.votes}.</p>
    {:else}
      <h2 id="mvp" class="mb-1">Elige al MVP</h2>
      <p class="mb-4 text-muted">
        Votos: {data.voting.votes}. El resultado se ve al cerrar, el {formatDateTime(
          data.voting.closesAt,
        )}
      </p>
      {#if vote.error}<div class="mb-3">
          <Alert tone="danger">{apiErrorMessage(vote.error)}</Alert>
        </div>{/if}
      {#if !data.voting.canVote}
        <p>Votan quienes jugaron este partido.</p>
      {:else if candidates.length === 0}
        <p>No hay otros jugadores por quienes votar.</p>
      {:else}
        <ul class="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
          {#each candidates as player (player.participantId)}
            {@const chosen = data.voting.myVote === player.participantId}
            <li>
              <button
                type="button"
                class={[
                  'flex h-full w-full flex-col items-center rounded-lg border-2 pt-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:cursor-wait',
                  chosen ? 'border-card bg-pitch' : 'border-line bg-surface hover:border-pitch',
                ]}
                aria-pressed={chosen}
                disabled={vote.isPending}
                onclick={() => {
                  vote.mutate(player.participantId)
                }}
              >
                <PlayerAvatar avatar={player.avatar} animated={chosen} class="h-20" />
                <span
                  class={[
                    'mt-1 flex w-full flex-1 flex-col justify-center px-1 py-1.5 leading-tight font-semibold break-words',
                    chosen && 'bg-card',
                  ]}
                >
                  {player.name}
                  {#if chosen}<span class="text-sm font-normal">Tu voto</span>{/if}
                </span>
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </section>
{:else}
  <div class="mt-6"><QueryState query={stats} /></div>
{/if}
