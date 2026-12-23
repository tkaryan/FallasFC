<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import type { Team } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import { teamFormSchema, toTeamValues } from './forms'
  import { createTeam, teamKeys, updateTeam } from './queries'

  /** Creates a team, or edits the one it receives. */
  const { team }: { team?: Team } = $props()

  const queryClient = useQueryClient()
  let savedValues = $state.raw<string>()

  const form = createForm({
    initial: untrack(() => toTeamValues(team)),
    schema: teamFormSchema,
    onSubmit: async (values) => {
      const saved = team ? await updateTeam(team.id, values) : await createTeam(values)
      await queryClient.invalidateQueries({ queryKey: teamKeys.all })
      savedValues = JSON.stringify(form.values)
      if (!team) await goto(resolve('/(app)/teams/[teamId]', { teamId: saved.id }))
    },
    errorMessage: apiErrorMessage,
  })
</script>

<Form {form} submitLabel={team ? 'Guardar equipo' : 'Crear equipo'} submittingLabel="Guardando…">
  {#if team && savedValues === JSON.stringify(form.values)}
    <Alert tone="success">Guardamos el equipo.</Alert>
  {/if}
  <TextField label="Nombre" name="name" bind:value={form.values.name} error={form.errors.name} />
  <TextField
    label="Descripción (opcional)"
    name="description"
    bind:value={form.values.description}
    error={form.errors.description}
  />
  <div class="grid grid-cols-2 gap-4">
    <TextField
      label="Color principal"
      type="color"
      name="primaryColor"
      bind:value={form.values.primaryColor}
      error={form.errors.primaryColor}
    />
    <TextField
      label="Color secundario"
      type="color"
      name="secondaryColor"
      bind:value={form.values.secondaryColor}
      error={form.errors.secondaryColor}
    />
  </div>
  <TextField
    label="Grupo de WhatsApp (opcional)"
    type="url"
    name="whatsappUrl"
    hint="Enlace de invitación, como https://chat.whatsapp.com/…"
    bind:value={form.values.whatsappUrl}
    error={form.errors.whatsappUrl}
  />
</Form>
