<script lang="ts">
  import { page } from '$app/state'
  import { SectionMenu } from '#lib/components/index.js'
  import { TeamMatches } from '#lib/features/matches/index.js'
  import { TeamRanking } from '#lib/features/stats/index.js'
  import { TeamMembers, TeamOverview } from '#lib/features/teams/index.js'
  import { currentSection } from '#lib/utils/section.js'

  const SECTIONS = { partidos: 'Partidos', tabla: 'Tabla', integrantes: 'Integrantes' }
  const teamId = $derived(page.params.teamId ?? '')
  const section = $derived(currentSection(page.url, SECTIONS))
</script>

<svelte:head><title>Equipo · Fallas FC</title></svelte:head>

{#key teamId}
  <TeamOverview {teamId} />
  <SectionMenu label="Secciones del equipo" sections={SECTIONS} />
  {#if section === 'partidos'}
    <TeamMatches {teamId} />
  {:else if section === 'tabla'}
    <TeamRanking {teamId} />
  {:else}
    <TeamMembers {teamId} />
  {/if}
{/key}
