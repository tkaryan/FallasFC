<script lang="ts">
  import { page } from '$app/state'
  import { PlayerCard } from '#lib/features/stats/index.js'

  const playerId = $derived(page.params.playerId ?? '')
</script>

<svelte:head><title>Jugador · Fallas FC</title></svelte:head>

{#key playerId}<PlayerCard {playerId} />{/key}
