<script lang="ts">
  import { page } from '$app/state'
  import { SectionMenu } from '#lib/components/index.js'
  import { MatchHeader, MatchPanel, MatchPlayers } from '#lib/features/matches/index.js'
  import { MatchPayments } from '#lib/features/payments/index.js'
  import { MatchGoals, MatchMvp } from '#lib/features/stats/index.js'
  import { currentSection } from '#lib/utils/section.js'

  const SECTIONS = {
    partido: 'Partido',
    jugadores: 'Plantel',
    goles: 'Goles',
    mvp: 'MVP',
    pagos: 'Pagos',
  }
  const matchId = $derived(page.params.matchId ?? '')
  const section = $derived(currentSection(page.url, SECTIONS))
</script>

<svelte:head><title>Partido · Fallas FC</title></svelte:head>

{#key matchId}
  <MatchHeader {matchId} />
  <SectionMenu label="Secciones del partido" sections={SECTIONS} />
  {#if section === 'partido'}
    <MatchPanel {matchId} />
  {:else if section === 'jugadores'}
    <MatchPlayers {matchId} />
  {:else if section === 'goles'}
    <MatchGoals {matchId} />
  {:else if section === 'mvp'}
    <MatchMvp {matchId} />
  {:else}
    <MatchPayments {matchId} />
  {/if}
{/key}
