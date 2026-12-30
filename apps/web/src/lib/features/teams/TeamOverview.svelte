<script lang="ts">
  import { resolve } from '$app/paths'
  import { QueryState } from '#lib/components/index.js'
  import { createTeamQuery } from './queries'

  const { teamId }: { teamId: string } = $props()
  const team = createTeamQuery(() => teamId)
</script>

{#if team.data}
  <header class="turf p-5 sm:p-8">
    <h1 class="text-4xl leading-none font-extrabold break-words uppercase italic">
      {team.data.name}
    </h1>
    {#if team.data.description}<p class="mt-2">{team.data.description}</p>{/if}

    <div class="mt-4 flex flex-wrap gap-4">
      {#if team.data.whatsappUrl}
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
        <a class="underline" href={team.data.whatsappUrl} target="_blank" rel="noreferrer external">
          Grupo de WhatsApp
        </a>
      {/if}
      {#if team.data.role !== 'MEMBER'}
        <a class="underline" href={resolve('/(app)/teams/[teamId]/settings', { teamId })}>
          Configurar equipo
        </a>
      {/if}
    </div>
  </header>
{:else}
  <QueryState query={team} />
{/if}
