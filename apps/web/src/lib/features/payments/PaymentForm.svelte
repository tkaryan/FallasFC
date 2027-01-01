<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Form, ReceiptInput, SelectField, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { needsReceipt, type Debt, type PaymentMethod } from '@fallas-fc/contracts'
  import { useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import { paymentFormSchema, toPaymentValues } from './forms'
  import { PAYMENT_METHOD_LABELS, soles } from './labels'
  import { declarePayment, paymentKeys, registerPayment } from './queries'

  interface Props {
    matchId: string
    /** Participants that can be paid for. The form is rebuilt when they change. */
    debts: Debt[]
    methods: PaymentMethod[]
    /** An administrator registering money already received. */
    manual?: boolean
    onsuccess?: () => void
  }

  const { matchId, debts, methods, manual = false, onsuccess }: Props = $props()
  const queryClient = useQueryClient()
  const ids = untrack(() => debts.map((debt) => debt.participantId))
  // Kept until the server answers, so that retrying does not pay twice.
  let idempotencyKey = crypto.randomUUID()
  let receipt = $state<File | null>(null)
  let receiptError = $state<string | null>(null)

  const form = createForm({
    initial: untrack(() => toPaymentValues(ids, !manual, methods[0] ?? 'CASH')),
    schema: paymentFormSchema(ids),
    onSubmit: async (values) => {
      const id = untrack(() => matchId)
      const payment = { ...values, idempotencyKey }
      if (untrack(() => manual)) {
        await registerPayment(id, payment)
      } else {
        const asksReceipt = needsReceipt(values.method)
        if (asksReceipt && !receipt) {
          receiptError = 'Adjunta la captura para continuar.'
          return
        }
        await declarePayment(id, payment, asksReceipt ? receipt : null)
      }
      idempotencyKey = crypto.randomUUID()
      onsuccess?.()
      await queryClient.invalidateQueries({ queryKey: paymentKeys.match(matchId) })
    },
    errorMessage: apiErrorMessage,
  })

  const selected = $derived(debts.filter((debt) => form.values[debt.participantId] === true))
  const total = $derived(
    selected.reduce((cents, debt) => cents + Math.round(Number(debt.amount) * 100), 0) / 100,
  )
  const options = $derived(
    Object.fromEntries(methods.map((method) => [method, PAYMENT_METHOD_LABELS[method]])),
  )
</script>

<Form
  {form}
  submitLabel={manual ? 'Registrar como pagado' : 'Enviar pago'}
  submittingLabel="Registrando…"
>
  <fieldset>
    <legend class="font-medium">{manual ? '¿Quiénes pagaron?' : '¿Por quiénes pagaste?'}</legend>
    {#each debts as debt (debt.participantId)}
      <label class="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          class="size-5"
          checked={form.values[debt.participantId] === true}
          onchange={(event) => {
            form.values[debt.participantId] = event.currentTarget.checked
          }}
        />
        <span class="flex-1">{debt.name}</span>
        <span>{soles(debt.amount)}</span>
      </label>
    {/each}
    {#if form.errors.participantIds}
      <p class="text-sm text-danger">{form.errors.participantIds}</p>
    {/if}
  </fieldset>
  <p class="font-semibold">Total: {soles(total.toFixed(2))}</p>
  <SelectField label="Método" name="method" {options} bind:value={form.values.method} />
  <TextField
    label="Número de operación (opcional)"
    name="operationNumber"
    bind:value={form.values.operationNumber}
    error={form.errors.operationNumber}
  />
  {#if !manual && form.values.method !== 'CASH'}
    <ReceiptInput bind:file={receipt} error={receiptError} />
  {/if}
</Form>
