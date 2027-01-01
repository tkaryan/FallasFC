<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Form } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import type { Profile } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import AvatarFields from './AvatarFields.svelte'
  import { avatarFormSchema, toAvatarValues } from './profile-form'
  import { saveProfile } from './profile-queries'

  const { profile }: { profile: Profile } = $props()
  const queryClient = useQueryClient()
  let savedValues = $state.raw<string>()

  const form = createForm({
    // A background refresh must not overwrite what the user is typing.
    initial: untrack(() => toAvatarValues(profile)),
    schema: avatarFormSchema,
    onSubmit: async (changes) => {
      await saveProfile(queryClient, changes)
      savedValues = JSON.stringify(form.values)
    },
    errorMessage: apiErrorMessage,
  })
</script>

<Form {form} submitLabel="Guardar avatar" submittingLabel="Guardando…">
  {#if savedValues === JSON.stringify(form.values)}
    <Alert tone="success">Guardamos tu avatar.</Alert>
  {/if}
  <AvatarFields
    bind:values={form.values}
    position={profile.preferredPosition}
    numberError={form.errors.jerseyNumber}
  />
</Form>
