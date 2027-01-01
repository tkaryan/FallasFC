<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { ActionMenu, Alert, Button, ConfirmButton, Modal } from '#lib/components/index.js'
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

<li class="flow-root px-3 py-2">
  <div class="float-right ml-3 flex items-center gap-3">
    <span class="font-medium tabular-nums">{soles(payment.amount)}</span>
    <ActionMenu label="Opciones del pago de {payment.payerName}">
      {#snippet children(close: () => void)}
        <Button
          variant="secondary"
          size="sm"
          onclick={() => {
            close()
            showsHistory = true
          }}
        >
          Historial
        </Button>
        {#if canManage && payment.status === 'CONFIRMED'}{@render reject('Anular', close)}{/if}
      {/snippet}
    </ActionMenu>
  </div>
  <p class="font-medium wrap-anywhere">{payment.payerName}</p>
  <p class="text-sm text-muted">
    {PAYMENT_STATUS_LABELS[payment.status]} · {PAYMENT_METHOD_LABELS[payment.method]}
    {payment.operationNumber ? `· op. ${payment.operationNumber}` : ''}
    {payment.receiptIds.length === 0 ? '· sin comprobante' : ''}
  </p>
  {#if payment.participantNames.join() !== payment.payerName}
    <p class="text-sm text-muted">Por: {payment.participantNames.join(', ')}</p>
  {/if}
  {#if payment.reviewReason}
    <p class="text-sm text-danger">{REVIEW_REASON_LABELS[payment.reviewReason]}</p>
  {/if}
  {#if payment.analysis?.pending}
    <p class="text-sm text-muted">La IA está leyendo el comprobante…</p>
  {:else if payment.analysis?.reading}
    {@render aiReading(payment.analysis.reading)}
  {/if}
  {#if action.error}<Alert tone="danger">{apiErrorMessage(action.error)}</Alert>{/if}
  <div class="mt-1.5 flex flex-wrap items-center gap-2 empty:hidden">
    {#if canManage && payment.status === 'REVIEW'}
      <Button
        size="sm"
        disabled={action.isPending}
        onclick={() => {
          action.mutate(confirmPayment)
        }}
      >
        Confirmar
      </Button>
      {@render reject('Rechazar')}
    {/if}
    <Receipts {matchId} {payment} />
  </div>
</li>

{#if showsHistory}
  <Modal
    title="Historial del pago"
    lightDismiss
    onclose={() => {
      showsHistory = false
    }}
  >
    <PaymentHistory {matchId} paymentId={payment.id} />
  </Modal>
{/if}

{#snippet reject(label: string, onasked?: () => void)}
  <ConfirmButton
    {label}
    describe="{label} el pago de {payment.payerName}"
    size="sm"
    disabled={action.isPending}
    onconfirm={() => {
      onasked?.()
      action.mutate(rejectPayment)
    }}
  />
{/snippet}

{#snippet aiReading(reading: NonNullable<NonNullable<Payment['analysis']>['reading']>)}
  <p class="text-sm text-muted">
    La IA leyó: {reading.amount === null ? 'sin importe' : soles(reading.amount.toFixed(2))} a
    {reading.recipientName ?? 'destinatario ilegible'} · operación
    {reading.operationNumber ?? '—'} · {reading.transactionDate ?? 'sin fecha'}
  </p>
{/snippet}
