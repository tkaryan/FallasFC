<script lang="ts">
  import { resolve } from '$app/paths'
  import { QueryState, buttonClass } from '#lib/components/index.js'
  import { createTeamQuery } from '../teams/index.js'
  import MatchCards from './MatchCards.svelte'
  import { createTeamMatchesQuery } from './queries'

  const { teamId }: { teamId: string } = $props()
  const team = createTeamQuery(() => teamId)
  const matches = createTeamMatchesQuery(() => teamId)
</script>

{#if team.data}
  <section class="mt-4" aria-labelledby="team-matches">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 id="team-matches">Partidos</h2>
      {#if team.data.role !== 'MEMBER'}
        <a
          class={buttonClass('primary', 'sm')}
          href={resolve('/(app)/teams/[teamId]/matches/new', { teamId })}
        >
          Crear partido
        </a>
      {/if}
    </div>
    {#if matches.data}
      {#if matches.data.length === 0}
        <p class="text-muted">Todavía no hay partidos.</p>
      {:else}
        <MatchCards matches={matches.data} wide />
      {/if}
    {:else}
      <QueryState query={matches} />
    {/if}
  </section>
{/if}
