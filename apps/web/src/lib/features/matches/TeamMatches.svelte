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
  <section class="mt-8" aria-labelledby="team-matches">
    <h2 id="team-matches" class="mb-3">Partidos</h2>
    {#if matches.data}
      {#if matches.data.length === 0}
        <p class="text-muted">Todavía no hay partidos.</p>
      {:else}
        <MatchCards matches={matches.data} />
      {/if}
    {:else}
      <QueryState query={matches} />
    {/if}
    {#if team.data.role !== 'MEMBER'}
      <a
        class={['mt-4 w-full', buttonClass()]}
        href={resolve('/(app)/teams/[teamId]/matches/new', { teamId })}
      >
        Crear partido
      </a>
    {/if}
  </section>
{/if}
