<script lang="ts">
  import { QueryState } from '#lib/components/index.js'
  import MatchCards from './MatchCards.svelte'
  import { createMyMatchesQuery } from './queries'

  const matches = createMyMatchesQuery()
</script>

<section class="mt-6" aria-labelledby="my-matches">
  <h2 id="my-matches" class="mb-3 text-lg font-semibold">Próximos partidos</h2>
  {#if matches.data}
    {#if matches.data.length === 0}
      <p class="text-muted">No tienes partidos por jugar.</p>
    {:else}
      <MatchCards matches={matches.data} />
    {/if}
  {:else}
    <QueryState query={matches} />
  {/if}
</section>
