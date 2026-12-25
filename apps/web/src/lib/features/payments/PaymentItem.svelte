<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, ConfirmButton } from '#lib/components/index.js'
  import type { Payment } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import {
    PAYMENT_METHOD_LABELS,
    PAYMENT_STATUS_LABELS,
    REVIEW_REASON_LABELS,
    soles,
  } from './labels'
  import PaymentHistory from './PaymentHistory.svelte'
  import Receipts from './Receipts.svelte'
  import { confirmPayment, paymentKeys, rejectPayment } from './queries'

  interface Props {
    matchId: string
    payment: Payment
    canManage: boolean
  }

  const { matchId, payment, canManage }: Props = $props()
  const queryClient = useQueryClient()
  let showsHistory = $state(false)

  const action = createMutation(() => ({
    mutationFn: (run: (paymentId: string) => Promise<unknown>) => run(payment.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: paymentKeys.match(matchId) }),
  }))
</script>

<li class="p-3">
  <p class="flex justify-between gap-3 font-medium">
    <span>{payment.payerName}</span>
    <span>{soles(payment.amount)}</span>
  </p>
  <p class="text-sm text-muted">
    {PAYMENT_STATUS_LABELS[payment.status]} · {PAYMENT_METHOD_LABELS[payment.method]}
    {payment.operationNumber ? `· op. ${payment.operationNumber}` : ''}
  </p>
  <p class="text-sm text-muted">Por: {payment.participantNames.join(', ')}</p>
  {#if payment.reviewReason}
    <p class="text-sm text-danger">{REVIEW_REASON_LABELS[payment.reviewReason]}</p>
  {/if}
  <Receipts {matchId} {payment} />
  {#if payment.analysis?.pending}
    <p class="text-sm text-muted">La IA está leyendo el comprobante…</p>
  {:else if payment.analysis?.reading}
    {@render aiReading(payment.analysis.reading)}
  {/if}
  {#if action.error}<Alert tone="danger">{apiErrorMessage(action.error)}</Alert>{/if}
  <div class="mt-2 flex flex-wrap gap-2">
    {#if canManage && payment.status === 'REVIEW'}
      <Button
        disabled={action.isPending}
        onclick={() => {
          action.mutate(confirmPayment)
        }}
      >
        Confirmar
      </Button>
    {/if}
    {#if canManage && payment.status !== 'PENDING'}
      <ConfirmButton
        label={payment.status === 'REVIEW' ? 'Rechazar' : 'Anular'}
        describe="Rechazar el pago de {payment.payerName}"
        disabled={action.isPending}
        onconfirm={() => {
          action.mutate(rejectPayment)
        }}
      />
    {/if}
    <Button
      variant="secondary"
      onclick={() => {
        showsHistory = !showsHistory
      }}
    >
      Historial
    </Button>
  </div>
  {#if showsHistory}<PaymentHistory {matchId} paymentId={payment.id} />{/if}
</li>

{#snippet aiReading(reading: NonNullable<NonNullable<Payment['analysis']>['reading']>)}
  <p class="text-sm text-muted">
    La IA leyó: {reading.amount === null ? 'sin importe' : soles(reading.amount.toFixed(2))} a
    {reading.recipientName ?? 'destinatario ilegible'} · operación
    {reading.operationNumber ?? '—'} · {reading.transactionDate ?? 'sin fecha'}
  </p>
{/snippet}
