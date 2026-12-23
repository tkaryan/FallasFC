<script lang="ts">
  import { resolve } from '$app/paths'
  import { QueryState } from '#lib/components/index.js'
  import MemberList from './MemberList.svelte'
  import { createTeamQuery } from './queries'

  const { teamId }: { teamId: string } = $props()
  const team = createTeamQuery(() => teamId)
</script>

{#if team.data}
  <h1 class="text-2xl font-bold">{team.data.name}</h1>
  {#if team.data.description}<p class="mt-1 text-muted">{team.data.description}</p>{/if}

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

  <MemberList team={team.data} />
{:else}
  <QueryState query={team} />
{/if}
