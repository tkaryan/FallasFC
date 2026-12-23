<script lang="ts">
  import { resolve } from '$app/paths'
  import MatchForm from './MatchForm.svelte'

  const { teamId }: { teamId: string } = $props()
</script>

<a class="underline" href={resolve('/(app)/teams/[teamId]', { teamId })}>Volver al equipo</a>
<h1 class="mt-2 mb-6 text-2xl font-bold">Crear partido</h1>
<MatchForm {teamId} />
