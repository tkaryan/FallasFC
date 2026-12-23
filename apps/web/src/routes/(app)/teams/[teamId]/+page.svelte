<script lang="ts">
  import { page } from '$app/state'
  import { TeamOverview } from '#lib/features/teams/index.js'

  const teamId = $derived(page.params.teamId ?? '')
</script>

<svelte:head><title>Equipo · Fallas FC</title></svelte:head>

{#key teamId}<TeamOverview {teamId} />{/key}
