<script lang="ts">
  import { resolve } from '$app/paths'
  import { QueryState, buttonClass } from '#lib/components/index.js'
  import { ROLE_LABELS } from './labels'
  import { createTeamsQuery } from './queries'

  const teams = createTeamsQuery()
</script>

<section class="mt-6" aria-labelledby="my-teams">
  <h2 id="my-teams" class="mb-3">Mis equipos</h2>

  {#if teams.data}
    {#if teams.data.length === 0}
      <p class="text-muted">Todavía no perteneces a ningún equipo.</p>
    {:else}
      <ul class="space-y-2">
        {#each teams.data as team (team.id)}
          <li>
            <a
              class="flex min-h-14 items-center gap-3 rounded-lg border border-line bg-surface p-3"
              href={resolve('/(app)/teams/[teamId]', { teamId: team.id })}
            >
              <span
                class="size-8 shrink-0 rounded-full border border-line"
                style:background-color={team.primaryColor}
                aria-hidden="true"
              ></span>
              <span class="flex-1 font-medium">{team.name}</span>
              <span class="text-sm text-muted">{ROLE_LABELS[team.role]}</span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}
    <a class={['mt-4 w-full', buttonClass()]} href={resolve('/(app)/teams/new')}> Crear equipo </a>
  {:else}
    <QueryState query={teams} />
  {/if}
</section>
