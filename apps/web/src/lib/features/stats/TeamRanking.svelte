<script lang="ts">
  import { resolve } from '$app/paths'
  import { PlayerAvatar, QueryState } from '#lib/components/index.js'
  import { createRankingQuery } from './queries'

  const { teamId }: { teamId: string } = $props()
  const ranking = createRankingQuery(() => teamId)
</script>

<section class="mt-4" aria-labelledby="ranking">
  <h2 id="ranking" class="mb-3">Tabla del equipo</h2>
  {#if ranking.data}
    {#if ranking.data.length === 0}
      <p class="text-muted">
        Aparecerá cuando se jueguen partidos y se registren goles o asistencia.
      </p>
    {:else}
      <div class="overflow-x-auto rounded-lg border border-line bg-surface">
        <table class="w-full text-left">
          <thead class="text-sm text-muted">
            <tr>
              <th scope="col" class="px-3 py-2 font-medium">Jugador</th>
              <th scope="col" class="p-2 text-right font-medium">
                <abbr title="Partidos jugados">PJ</abbr>
              </th>
              <th scope="col" class="p-2 text-right font-medium">Goles</th>
              <th scope="col" class="p-2 text-right font-medium">
                <abbr title="Asistencias">Asist.</abbr>
              </th>
              <th scope="col" class="p-3 text-right font-medium">MVP</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            {#each ranking.data as row (row.playerId)}
              <tr class={row.isSelf ? 'bg-sage' : ''}>
                <th scope="row" class="px-3 py-0 font-medium">
                  <a
                    class="flex min-h-11 items-center gap-2 break-words underline decoration-line underline-offset-4"
                    href={resolve('/(app)/players/[playerId]', { playerId: row.playerId })}
                  >
                    <PlayerAvatar avatar={row.avatar} class="h-9 shrink-0" />
                    {row.name}
                  </a>
                </th>
                <td class="px-2 text-right">{row.played}</td>
                <td class="px-2 text-right font-semibold">{row.goals}</td>
                <td class="px-2 text-right">{row.assists}</td>
                <td class="px-3 text-right">{row.mvps}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {:else}
    <QueryState query={ranking} />
  {/if}
</section>
