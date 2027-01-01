<script lang="ts">
  import { resolve } from '$app/paths'
  import { QueryState } from '#lib/components/index.js'
  import { createTeamQuery } from './queries'

  const { teamId }: { teamId: string } = $props()
  const team = createTeamQuery(() => teamId)
</script>

{#if team.data}
  <header class="turf flex flex-wrap items-baseline gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
    <h1
      class="min-w-0 text-3xl leading-none font-extrabold wrap-anywhere uppercase italic sm:text-4xl"
    >
      {team.data.name}
    </h1>
    {#if team.data.description}<p>{team.data.description}</p>{/if}

    <div class="flex flex-wrap gap-x-4 empty:hidden">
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
