<script lang="ts">
  import { Button, PlayerAvatar, QueryState } from '#lib/components/index.js'
  import PlayerScore from './PlayerScore.svelte'
  import { createMatchStatsQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const stats = createMatchStatsQuery(() => matchId)
  let correcting = $state<string | null>(null)
  const own = $derived(stats.data?.players.find((player) => player.isSelf))
  const others = $derived(stats.data?.players.filter((player) => !player.isSelf) ?? [])
</script>

{#if stats.data}
  {#if stats.data.players.length === 0}
    <p class="mt-6 text-muted">Cuando empiece el partido, cada jugador anota aquí lo suyo.</p>
  {/if}
  <div
    class={[
      'mt-4 grid items-start gap-6',
      own && others.length > 0 && 'lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]',
    ]}
  >
    {#if own}
      <section aria-labelledby="own-goals">
        <h2 id="own-goals" class="mb-3">Tu partido</h2>
        {#if own.canEdit}
          <div class="flex items-center gap-4 rounded-lg border border-line bg-surface p-3">
            <PlayerAvatar avatar={own.avatar} class="h-24 shrink-0" />
            <PlayerScore {matchId} player={own} />
          </div>
        {:else}
          <p>Goles: {own.goals} · Asistencias: {own.assists}</p>
          <p class="text-sm text-muted">Ya no se puede cambiar. Pídeselo a un administrador.</p>
        {/if}
      </section>
    {/if}
    {#if others.length > 0}
      <section aria-labelledby="goals">
        <h2 id="goals" class="mb-3">Compañeros</h2>
        <ul
          class="divide-y divide-line rounded-lg border border-line bg-surface lg:max-h-[max(18rem,100dvh-19rem)] lg:overflow-y-auto"
        >
          {#each others as player (player.participantId)}
            <li class="px-3 py-1">
              <div class="flex items-center gap-3">
                <PlayerAvatar avatar={player.avatar} class="h-9 shrink-0" />
                <span class="min-w-0 flex-1 leading-tight font-medium wrap-anywhere">
                  {player.name}
                </span>
                <span class="text-right text-sm leading-tight sm:flex sm:gap-3">
                  <span class="block">{player.goals} {player.goals === 1 ? 'gol' : 'goles'}</span>
                  <span class="block">
                    {player.assists}
                    {player.assists === 1 ? 'asistencia' : 'asistencias'}
                  </span>
                </span>
                {#if player.canEdit}
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label="Corregir a {player.name}"
                    aria-expanded={correcting === player.participantId}
                    onclick={() => {
                      correcting = correcting === player.participantId ? null : player.participantId
                    }}
                  >
                    Corregir
                  </Button>
                {/if}
              </div>
              {#if player.canEdit && correcting === player.participantId}
                <PlayerScore {matchId} {player} />
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>
{:else}
  <div class="mt-6"><QueryState query={stats} /></div>
{/if}
