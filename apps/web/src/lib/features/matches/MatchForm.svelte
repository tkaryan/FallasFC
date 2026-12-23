<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Form, SelectField, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import type { Match } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import { createAccountsQuery } from '../teams/index.js'
  import { matchFormSchema, toMatchValues } from './forms'
  import { createMatch, matchKeys, updateMatch } from './queries'

  /** Creates a match for the team, or edits the one it receives. */
  const { teamId, match }: { teamId: string; match?: Match } = $props()

  const queryClient = useQueryClient()
  const accounts = createAccountsQuery(() => teamId)
  const accountOptions = $derived({
    '': 'Sin definir',
    ...Object.fromEntries(
      (accounts.data ?? []).map((account) => [
        account.id,
        `${account.holderName} · ${account.phone}`,
      ]),
    ),
  })

  const form = createForm({
    initial: untrack(() => toMatchValues(match)),
    schema: matchFormSchema,
    onSubmit: async (values) => {
      const saved = match
        ? await updateMatch(match.id, values)
        : await createMatch(
            untrack(() => teamId),
            values,
          )
      await queryClient.invalidateQueries({ queryKey: matchKeys.all })
      await goto(resolve('/(app)/matches/[matchId]', { matchId: saved.id }))
    },
    errorMessage: apiErrorMessage,
  })
</script>

<Form
  {form}
  submitLabel={match ? 'Guardar partido' : 'Crear borrador'}
  submittingLabel="Guardando…"
>
  <TextField label="Nombre" name="name" bind:value={form.values.name} error={form.errors.name} />
  <TextField
    label="Empieza"
    type="datetime-local"
    name="startsAt"
    bind:value={form.values.startsAt}
    error={form.errors.startsAt}
  />
  <TextField
    label="Termina"
    type="datetime-local"
    name="endsAt"
    bind:value={form.values.endsAt}
    error={form.errors.endsAt}
  />
  <TextField
    label="Cancha"
    name="venueName"
    bind:value={form.values.venueName}
    error={form.errors.venueName}
  />
  <TextField
    label="Enlace del mapa (opcional)"
    type="url"
    name="venueUrl"
    bind:value={form.values.venueUrl}
    error={form.errors.venueUrl}
  />
  <div class="grid grid-cols-2 gap-4">
    <TextField
      label="Costo de la cancha"
      inputmode="decimal"
      name="reservationCost"
      bind:value={form.values.reservationCost}
      error={form.errors.reservationCost}
    />
    <TextField
      label="Precio por persona"
      inputmode="decimal"
      name="pricePerPerson"
      bind:value={form.values.pricePerPerson}
      error={form.errors.pricePerPerson}
    />
    <TextField
      label="Cupos"
      inputmode="numeric"
      name="maxParticipants"
      bind:value={form.values.maxParticipants}
      error={form.errors.maxParticipants}
    />
    <TextField
      label="Invitados por jugador"
      inputmode="numeric"
      name="guestLimit"
      placeholder="Del equipo"
      bind:value={form.values.guestLimit}
      error={form.errors.guestLimit}
    />
  </div>
  <label class="flex min-h-11 items-center gap-3">
    <input type="checkbox" class="size-5" bind:checked={form.values.waitlistEnabled} />
    Permitir lista de espera
  </label>
  <SelectField
    label="Cuenta que recibe los pagos"
    name="paymentAccountId"
    options={accountOptions}
    bind:value={form.values.paymentAccountId}
    error={form.errors.paymentAccountId}
  />
</Form>
