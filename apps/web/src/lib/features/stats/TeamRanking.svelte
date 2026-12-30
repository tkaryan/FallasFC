<script lang="ts">
  import { QueryState } from '#lib/components/index.js'
  import { createRankingQuery } from './queries'

  const { teamId }: { teamId: string } = $props()
  const ranking = createRankingQuery(() => teamId)
</script>

<section class="mt-8" aria-labelledby="ranking">
  <h2 id="ranking" class="mb-3 text-lg font-semibold">Tabla del equipo</h2>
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
              <th scope="col" class="p-3 font-medium">Jugador</th>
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
                <th scope="row" class="p-3 font-medium break-words">{row.name}</th>
                <td class="p-2 text-right">{row.played}</td>
                <td class="p-2 text-right font-semibold">{row.goals}</td>
                <td class="p-2 text-right">{row.assists}</td>
                <td class="p-3 text-right">{row.mvps}</td>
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
