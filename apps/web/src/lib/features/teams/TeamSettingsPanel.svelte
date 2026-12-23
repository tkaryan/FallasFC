<script lang="ts">
  import { resolve } from '$app/paths'
  import { Alert, QueryState } from '#lib/components/index.js'
  import PaymentAccounts from './PaymentAccounts.svelte'
  import { createSettingsQuery, createTeamQuery } from './queries'
  import SettingsForm from './SettingsForm.svelte'
  import TeamForm from './TeamForm.svelte'

  const { teamId }: { teamId: string } = $props()
  const team = createTeamQuery(() => teamId)
  const settings = createSettingsQuery(() => teamId)
</script>

<a class="underline" href={resolve('/(app)/teams/[teamId]', { teamId })}>Volver al equipo</a>
<h1 class="mt-2 mb-6 text-2xl font-bold">Configurar equipo</h1>

{#if team.data?.role === 'MEMBER'}
  <Alert tone="danger">Solo los administradores pueden configurar el equipo.</Alert>
{:else if team.data && settings.data}
  <h2 class="mb-3 text-lg font-semibold">Identidad</h2>
  <TeamForm team={team.data} />
  <h2 class="mt-10 mb-3 text-lg font-semibold">Partidos y pagos</h2>
  <SettingsForm {teamId} settings={settings.data} />
  <h2 class="mt-10 mb-3 text-lg font-semibold">Cuentas que reciben pagos</h2>
  <PaymentAccounts {teamId} />
{:else}
  <QueryState query={team.data ? settings : team} />
{/if}
