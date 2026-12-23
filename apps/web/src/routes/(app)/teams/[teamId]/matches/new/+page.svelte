<script lang="ts">
  import { page } from '$app/state'
  import { NewMatch } from '#lib/features/matches/index.js'

  const teamId = $derived(page.params.teamId ?? '')
</script>

<svelte:head><title>Crear partido · Fallas FC</title></svelte:head>

{#key teamId}<NewMatch {teamId} />{/key}
