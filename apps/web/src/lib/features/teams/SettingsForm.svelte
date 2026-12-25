<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Form, SelectField, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { paymentMethodSchema, type TeamSettings } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import { settingsFormSchema, toSettingsValues } from './forms'
  import { METHOD_LABELS } from './labels'
  import { teamKeys, updateSettings } from './queries'

  const { teamId, settings }: { teamId: string; settings: TeamSettings } = $props()
  const queryClient = useQueryClient()
  let savedValues = $state.raw<string>()

  const form = createForm({
    initial: untrack(() => toSettingsValues(settings)),
    schema: settingsFormSchema,
    onSubmit: async (changes) => {
      const saved = await updateSettings(
        untrack(() => teamId),
        changes,
      )
      queryClient.setQueryData(teamKeys.settings(teamId), saved)
      savedValues = JSON.stringify(form.values)
    },
    errorMessage: apiErrorMessage,
  })
</script>

<Form {form} submitLabel="Guardar configuración" submittingLabel="Guardando…">
  {#if savedValues === JSON.stringify(form.values)}
    <Alert tone="success">Guardamos la configuración.</Alert>
  {/if}
  <TextField
    label="Invitados por jugador"
    inputmode="numeric"
    name="defaultGuestLimit"
    bind:value={form.values.defaultGuestLimit}
    error={form.errors.defaultGuestLimit}
  />
  <fieldset>
    <legend class="font-medium">Métodos de pago habilitados</legend>
    {#each paymentMethodSchema.options as method (method)}
      <label class="flex min-h-11 items-center gap-3">
        <input type="checkbox" class="size-5" bind:checked={form.values[method]} />
        {METHOD_LABELS[method]}
      </label>
    {/each}
    {#if form.errors.paymentMethods}
      <p class="text-sm text-danger">{form.errors.paymentMethods}</p>
    {/if}
  </fieldset>
  <SelectField
    label="Revisión de comprobantes (partidos nuevos)"
    name="paymentValidationMode"
    options={{ MANUAL: 'Manual', AI_ASSISTED: 'Con ayuda de IA' }}
    bind:value={form.values.paymentValidationMode}
    error={form.errors.paymentValidationMode}
  />
</Form>
