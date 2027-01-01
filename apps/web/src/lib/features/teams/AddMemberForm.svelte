<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { addMemberSchema } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { addMember, teamKeys } from './queries'

  const { teamId, onsuccess }: { teamId: string; onsuccess?: () => void } = $props()
  const queryClient = useQueryClient()

  const form = createForm({
    initial: { email: '' },
    schema: addMemberSchema,
    onSubmit: async ({ email }) => {
      await addMember(teamId, email)
      form.reset()
      onsuccess?.()
      await queryClient.invalidateQueries({ queryKey: teamKeys.members(teamId) })
    },
    errorMessage: apiErrorMessage,
  })
</script>

<Form {form} submitLabel="Agregar" submittingLabel="Agregando…">
  <TextField
    label="Correo de su cuenta"
    type="email"
    name="email"
    hint="Debe haber ingresado a la aplicación al menos una vez."
    bind:value={form.values.email}
    error={form.errors.email}
  />
</Form>
