<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import type { Profile } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import { infoFormSchema, POSITION_LABELS, toInfoValues } from './profile-form'
  import { saveProfile } from './profile-queries'

  const { profile }: { profile: Profile } = $props()
  const queryClient = useQueryClient()
  const positionId = $props.id()
  let savedValues = $state.raw<string>()

  const form = createForm({
    // A background refresh must not overwrite what the user is typing.
    initial: untrack(() => toInfoValues(profile)),
    schema: infoFormSchema,
    onSubmit: async (changes) => {
      await saveProfile(queryClient, changes)
      savedValues = JSON.stringify(form.values)
    },
    errorMessage: apiErrorMessage,
  })
</script>

<Form {form} submitLabel="Guardar información" submittingLabel="Guardando…">
  {#if savedValues === JSON.stringify(form.values)}
    <Alert tone="success">Guardamos tus datos.</Alert>
  {/if}
  <p class="wrap-anywhere text-muted">Correo: {profile.email}</p>
  <div class="grid items-start gap-4 sm:grid-cols-2">
    <TextField
      label="Nombre y apellido"
      name="fullName"
      autocomplete="name"
      bind:value={form.values.fullName}
      error={form.errors.fullName}
    />
    <TextField
      label="Apodo (opcional)"
      name="nickname"
      autocomplete="nickname"
      bind:value={form.values.nickname}
      error={form.errors.nickname}
    />
    <TextField
      label="Celular (opcional)"
      type="tel"
      name="phone"
      inputmode="numeric"
      autocomplete="tel-national"
      bind:value={form.values.phone}
      error={form.errors.phone}
    />
    <div>
      <label for={positionId} class="block font-medium">Posición preferida (opcional)</label>
      <select
        id={positionId}
        name="preferredPosition"
        bind:value={form.values.preferredPosition}
        class="mt-1 min-h-11 w-full rounded-lg border border-line bg-surface px-3 focus-visible:outline-2 focus-visible:outline-pitch"
      >
        <option value="">Sin preferencia</option>
        {#each Object.entries(POSITION_LABELS) as [position, label] (position)}
          <option value={position}>{label}</option>
        {/each}
      </select>
    </div>
  </div>
</Form>
