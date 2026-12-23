<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import {
    Alert,
    ConfirmButton,
    Form,
    QueryState,
    SelectField,
    TextField,
  } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { createPaymentAccountSchema } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { WALLET_LABELS } from './labels'
  import { addAccount, createAccountsQuery, removeAccount, teamKeys } from './queries'

  const { teamId }: { teamId: string } = $props()
  const queryClient = useQueryClient()
  const accounts = createAccountsQuery(() => teamId)
  const refresh = () => queryClient.invalidateQueries({ queryKey: teamKeys.accounts(teamId) })

  const remove = createMutation(() => ({
    mutationFn: (accountId: string) => removeAccount(teamId, accountId),
    onSettled: refresh,
  }))

  const form = createForm({
    initial: { provider: 'YAPE', holderName: '', phone: '' },
    schema: createPaymentAccountSchema,
    onSubmit: async (account) => {
      await addAccount(teamId, account)
      form.reset()
      await refresh()
    },
    errorMessage: apiErrorMessage,
  })
</script>

{#if remove.error}<Alert tone="danger">{apiErrorMessage(remove.error)}</Alert>{/if}

{#if accounts.data}
  {#if accounts.data.length === 0}
    <p class="text-muted">Todavía no hay cuentas para recibir pagos.</p>
  {:else}
    <ul class="divide-y divide-line rounded-lg border border-line bg-surface">
      {#each accounts.data as account (account.id)}
        <li class="flex items-center justify-between gap-3 p-3">
          <span>
            <span class="block font-medium">{account.holderName}</span>
            <span class="text-sm text-muted">
              {WALLET_LABELS[account.provider]} · {account.phone}
            </span>
          </span>
          <ConfirmButton
            label="Quitar"
            describe="Quitar la cuenta de {account.holderName}"
            disabled={remove.isPending}
            onconfirm={() => {
              remove.mutate(account.id)
            }}
          />
        </li>
      {/each}
    </ul>
  {/if}
{:else}
  <QueryState query={accounts} />
{/if}

<h3 class="mt-6 mb-2 font-semibold">Agregar mi cuenta</h3>
<Form {form} submitLabel="Agregar cuenta" submittingLabel="Agregando…">
  <SelectField
    label="Billetera"
    name="provider"
    options={WALLET_LABELS}
    bind:value={form.values.provider}
    error={form.errors.provider}
  />
  <TextField
    label="Nombre del titular"
    name="holderName"
    bind:value={form.values.holderName}
    error={form.errors.holderName}
  />
  <TextField
    label="Celular"
    type="tel"
    name="phone"
    inputmode="numeric"
    bind:value={form.values.phone}
    error={form.errors.phone}
  />
</Form>
