<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { addGuestSchema } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import { addGuest, matchKeys } from './queries'

  const { matchId }: { matchId: string } = $props()
  const queryClient = useQueryClient()

  const form = createForm({
    initial: { fullName: '' },
    schema: addGuestSchema,
    onSubmit: async ({ fullName }) => {
      await addGuest(
        untrack(() => matchId),
        fullName,
      )
      form.reset()
      await queryClient.invalidateQueries({ queryKey: matchKeys.all })
    },
    errorMessage: apiErrorMessage,
  })
</script>

<h3 class="mt-6 mb-2 font-semibold">Llevar un invitado</h3>
<Form {form} submitLabel="Agregar invitado" submittingLabel="Agregando…">
  <TextField
    label="Nombre del invitado"
    name="fullName"
    bind:value={form.values.fullName}
    error={form.errors.fullName}
  />
</Form>
