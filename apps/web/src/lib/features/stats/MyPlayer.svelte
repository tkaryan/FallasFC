<script lang="ts">
  import { resolve } from '$app/paths'
  import { QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import { createProfileQuery } from '../profile/index.js'
  import PlayerCard from './PlayerCard.svelte'
  import { createMyStatsQuery } from './queries'

  const profile = createProfileQuery()
  const stats = createMyStatsQuery()
</script>

{#if profile.data}
  <PlayerCard playerId={profile.data.playerId} />
  <section class="mt-8" aria-labelledby="history">
    <h2 id="history" class="mb-3">Mis partidos</h2>
    {#if !stats.data}
      <QueryState query={stats} />
    {:else if stats.data.matches.length === 0}
      <p class="text-muted">
        Todavía no hay partidos jugados. Cuentan cuando se marca tu asistencia o un gol.
      </p>
    {:else}
      <ul class="divide-y divide-line rounded-lg border border-line bg-surface">
        {#each stats.data.matches as match (match.matchId)}
          <li>
            <a
              class="block p-3 hover:bg-sage"
              href={resolve('/(app)/matches/[matchId]', { matchId: match.matchId })}
            >
              <span class="font-medium">{match.matchName}</span>
              {#if match.mvp}<span class="ml-1 bg-card px-2 font-poster font-bold">MVP</span>{/if}
              <span class="block text-sm text-muted">
                {formatDateTime(match.startsAt)} · {match.teamName}
              </span>
              <span class="block text-sm">
                Goles: {match.goals} · Asistencias: {match.assists}
              </span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{:else}
  <QueryState query={profile} />
{/if}
