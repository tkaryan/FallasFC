<script lang="ts">
  import { page } from '$app/state'
  import { TeamSettingsPanel } from '#lib/features/teams/index.js'

  const teamId = $derived(page.params.teamId ?? '')
</script>

<svelte:head><title>Configurar equipo · Fallas FC</title></svelte:head>

{#key teamId}<TeamSettingsPanel {teamId} />{/key}
