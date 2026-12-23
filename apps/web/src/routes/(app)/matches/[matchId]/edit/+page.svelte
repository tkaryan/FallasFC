<script lang="ts">
  import { page } from '$app/state'
  import { EditMatch } from '#lib/features/matches/index.js'

  const matchId = $derived(page.params.matchId ?? '')
</script>

<svelte:head><title>Editar partido · Fallas FC</title></svelte:head>

{#key matchId}<EditMatch {matchId} />{/key}
