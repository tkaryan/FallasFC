<script lang="ts">
  import { resolve } from '$app/paths'
  import { QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import { createProfileQuery } from '../profile/index.js'
  import { createMyStatsQuery } from './queries'

  const profile = createProfileQuery()
  const stats = createMyStatsQuery()
  const totals = $derived(
    stats.data
      ? [
          { label: 'Partidos', value: stats.data.played },
          { label: 'Goles', value: stats.data.goals },
          { label: 'Asistencias', value: stats.data.assists },
          { label: 'MVP', value: stats.data.mvps },
        ]
      : [],
  )
</script>

<header class="rounded-md bg-pitch p-6 text-white">
  <h1 class="font-poster text-3xl font-extrabold break-words uppercase italic">
    {profile.data?.nickname ?? profile.data?.fullName ?? 'Mi jugador'}
  </h1>
  {#if stats.data}
    <dl class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
      {#each totals as total (total.label)}
        <div>
          <dt class="text-sm text-sage">{total.label}</dt>
          <dd class="text-3xl font-bold">{total.value}</dd>
        </div>
      {/each}
    </dl>
  {/if}
</header>

{#if stats.data}
  <section class="mt-8" aria-labelledby="history">
    <h2 id="history" class="mb-3 text-lg font-semibold">Mis partidos</h2>
    {#if stats.data.matches.length === 0}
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
              <span class="block font-medium">{match.matchName}{match.mvp ? ' · 🏆 MVP' : ''}</span>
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
  <div class="mt-8"><QueryState query={stats} /></div>
{/if}
