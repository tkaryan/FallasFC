<script lang="ts">
  import { page } from '$app/state'
  import { MatchPanel } from '#lib/features/matches/index.js'
  import { MatchStats } from '#lib/features/stats/index.js'
  import { MatchPayments } from '#lib/features/payments/index.js'

  const matchId = $derived(page.params.matchId ?? '')
</script>

<svelte:head><title>Partido · Fallas FC</title></svelte:head>

{#key matchId}
  <MatchPanel {matchId} />
  <MatchStats {matchId} />
  <MatchPayments {matchId} />
{/key}
