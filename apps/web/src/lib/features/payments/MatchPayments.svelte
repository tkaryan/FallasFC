<script lang="ts">
  import { QueryState } from '#lib/components/index.js'
  import FinancialSummary from './FinancialSummary.svelte'
  import { PAYMENT_STATUS_LABELS, soles } from './labels'
  import PaymentForm from './PaymentForm.svelte'
  import PaymentItem from './PaymentItem.svelte'
  import { createBoardQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const board = createBoardQuery(() => matchId)

  const mine = $derived(board.data?.debts.filter((debt) => debt.canPay) ?? [])
  const unpaid = $derived(board.data?.debts.filter((debt) => debt.status === 'PENDING') ?? [])
  const keyOf = (debts: { participantId: string }[]) =>
    debts.map((debt) => debt.participantId).join()
</script>

{#if board.data}
  {@render content(board.data)}
{:else}
  <div class="mt-6"><QueryState query={board} /></div>
{/if}

{#snippet content(data: NonNullable<typeof board.data>)}
  {#if data.debts.length > 0 || data.payments.length > 0}
    <section class="mt-8" aria-labelledby="payments">
      <h2 id="payments" class="mb-3">Pagos</h2>

      {#if data.canManage}<FinancialSummary {matchId} />{/if}

      <ul class="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
        {#each data.debts as debt (debt.participantId)}
          <li class="flex justify-between gap-3 p-3">
            <span>
              <span class="block font-medium">{debt.name}</span>
              <span class="text-sm text-muted">
                {PAYMENT_STATUS_LABELS[debt.status]}{debt.evidence === 'MANUAL' ? ' · Manual' : ''}
              </span>
            </span>
            <span>{soles(debt.amount)}</span>
          </li>
        {/each}
      </ul>

      {#if mine.length > 0 && data.methods.length > 0}
        <h3 class="mt-6 mb-2 font-semibold">Registrar mi pago</h3>
        {#key keyOf(mine)}
          <PaymentForm {matchId} debts={mine} methods={data.methods} />
        {/key}
      {/if}

      {#if data.payments.length > 0}
        <h3 class="mt-6 mb-2 font-semibold">Movimientos</h3>
        <ul class="divide-y divide-line rounded-lg border border-line bg-surface">
          {#each data.payments as payment (payment.id)}
            <PaymentItem {matchId} {payment} canManage={data.canManage} />
          {/each}
        </ul>
      {/if}

      {#if data.canManage && unpaid.length > 0 && data.methods.length > 0}
        <details class="mt-6">
          <summary class="min-h-11 cursor-pointer font-semibold">
            Registrar un pago recibido
          </summary>
          {#key keyOf(unpaid)}
            <PaymentForm {matchId} debts={unpaid} methods={data.methods} manual />
          {/key}
        </details>
      {/if}
    </section>
  {:else}
    <p class="mt-6 text-muted">Aquí aparecerán los pagos cuando haya inscritos.</p>
  {/if}
{/snippet}
