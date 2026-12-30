<script lang="ts">
  import { PlayerAvatar, QueryState } from '#lib/components/index.js'
  import PlayerScore from './PlayerScore.svelte'
  import { createMatchStatsQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const stats = createMatchStatsQuery(() => matchId)
  const own = $derived(stats.data?.players.find((player) => player.isSelf))
  const others = $derived(stats.data?.players.filter((player) => !player.isSelf) ?? [])
</script>

{#if stats.data}
  {#if stats.data.players.length === 0}
    <p class="mt-6 text-muted">Cuando empiece el partido, cada jugador anota aquí lo suyo.</p>
  {/if}
  {#if own}
    <section class="mt-6" aria-labelledby="own-goals">
      <h2 id="own-goals" class="mb-3">Tu partido</h2>
      {#if own.canEdit}
        <div class="flex items-center gap-4 rounded-lg border border-line bg-surface p-4">
          <PlayerAvatar avatar={own.avatar} class="h-28 shrink-0" />
          <PlayerScore {matchId} player={own} />
        </div>
      {:else}
        <p>Goles: {own.goals} · Asistencias: {own.assists}</p>
        <p class="text-sm text-muted">Ya no se puede cambiar. Pídeselo a un administrador.</p>
      {/if}
    </section>
  {/if}
  {#if others.length > 0}
    <section class="mt-8" aria-labelledby="goals">
      <h2 id="goals" class="mb-3">Compañeros</h2>
      <ul class="divide-y divide-line rounded-lg border border-line bg-surface">
        {#each others as player (player.participantId)}
          <li class="px-3 py-2">
            <div class="flex items-center gap-3">
              <PlayerAvatar avatar={player.avatar} class="h-12 shrink-0" />
              <span class="min-w-0 flex-1 font-medium break-words">{player.name}</span>
              <span class="text-right text-sm">
                {player.goals}
                {player.goals === 1 ? 'gol' : 'goles'}<br />
                {player.assists}
                {player.assists === 1 ? 'asistencia' : 'asistencias'}
              </span>
            </div>
            {#if player.canEdit}
              <details>
                <summary class="flex min-h-11 cursor-pointer items-center underline">
                  Corregir a {player.name}
                </summary>
                <PlayerScore {matchId} {player} />
              </details>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}
{:else}
  <div class="mt-6"><QueryState query={stats} /></div>
{/if}
