<script lang="ts">
  import { Button, Modal, QueryState, ViewSwitch } from '#lib/components/index.js'
  import FinancialSummary from './FinancialSummary.svelte'
  import { PAYMENT_STATUS_LABELS, soles } from './labels'
  import { reviewFirst } from './order'
  import PaymentForm from './PaymentForm.svelte'
  import PaymentItem from './PaymentItem.svelte'
  import { createBoardQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const board = createBoardQuery(() => matchId)

  const mine = $derived(board.data?.debts.filter((debt) => debt.canPay) ?? [])
  const unpaid = $derived(board.data?.debts.filter((debt) => debt.status === 'PENDING') ?? [])
  const payments = $derived(reviewFirst(board.data?.payments ?? []))
  const inReview = $derived(payments.filter((payment) => payment.status === 'REVIEW').length)
  const keyOf = (debts: { participantId: string }[]) =>
    debts.map((debt) => debt.participantId).join()

  let view = $state<'debts' | 'payments'>('debts')
  let openForm = $state<'mine' | 'received' | null>(null)
  const formDebts = $derived(openForm === 'mine' ? mine : unpaid)
</script>

{#if board.data}
  {@render content(board.data)}
{:else}
  <div class="mt-6"><QueryState query={board} /></div>
{/if}

{#snippet content(data: NonNullable<typeof board.data>)}
  {#if data.debts.length > 0 || data.payments.length > 0}
    <section class="mt-4" aria-labelledby="payments">
      <div class="mb-3 flex flex-wrap items-center gap-2 empty:hidden">
        <h2 id="payments" class="mr-auto max-lg:sr-only">Pagos</h2>
        {#if mine.length > 0 && data.methods.length > 0}
          <Button
            size="sm"
            onclick={() => {
              openForm = 'mine'
            }}
          >
            Registrar mi pago
          </Button>
        {/if}
        {#if data.canManage && unpaid.length > 0 && data.methods.length > 0}
          <Button
            variant="secondary"
            size="sm"
            onclick={() => {
              openForm = 'received'
            }}
          >
            Registrar uno recibido
          </Button>
        {/if}
      </div>

      {#if data.canManage}<div class="mb-3"><FinancialSummary {matchId} /></div>{/if}

      <ViewSwitch
        label="Qué ver de los pagos"
        views={[
          { id: 'debts', label: `Cuotas (${String(data.debts.length)})` },
          {
            id: 'payments',
            label:
              data.canManage && inReview > 0
                ? `Revisar pagos (${String(inReview)})`
                : `Movimientos (${String(payments.length)})`,
          },
        ]}
        bind:value={view}
      />

      <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div class={view !== 'debts' ? 'max-lg:hidden' : ''}>
          <h3 class="mb-2 font-semibold max-lg:sr-only">Cuotas</h3>
          <ul
            class="scroller divide-y divide-line rounded-lg border border-line bg-surface leading-tight"
          >
            {#each data.debts as debt (debt.participantId)}
              <li class="flex min-h-10 items-center gap-3 px-3 py-1.5">
                <span class="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                  <span class="font-medium wrap-anywhere">{debt.name}</span>
                  <span class="text-sm text-muted">
                    {PAYMENT_STATUS_LABELS[debt.status]}{debt.evidence === 'MANUAL'
                      ? ' · Manual'
                      : ''}
                  </span>
                </span>
                <span class="shrink-0 tabular-nums">{soles(debt.amount)}</span>
              </li>
            {/each}
          </ul>
        </div>

        <div class={view !== 'payments' ? 'max-lg:hidden' : ''}>
          <h3 class="mb-2 font-semibold max-lg:sr-only">Movimientos</h3>
          {#if payments.length > 0}
            <ul class="scroller divide-y divide-line rounded-lg border border-line bg-surface">
              {#each payments as payment (payment.id)}
                <PaymentItem {matchId} {payment} canManage={data.canManage} />
              {/each}
            </ul>
          {:else}
            <p class="text-muted">Todavía no hay pagos registrados.</p>
          {/if}
        </div>
      </div>
    </section>
  {:else}
    <p class="mt-6 text-muted">Aquí aparecerán los pagos cuando haya inscritos.</p>
  {/if}

  {#if openForm && formDebts.length > 0}
    <Modal
      title={openForm === 'mine' ? 'Registrar mi pago' : 'Registrar un pago recibido'}
      onclose={() => {
        openForm = null
      }}
    >
      {#snippet children(close: () => void)}
        {#key keyOf(formDebts)}
          <PaymentForm
            {matchId}
            debts={formDebts}
            methods={data.methods}
            manual={openForm === 'received'}
            onsuccess={close}
          />
        {/key}
      {/snippet}
    </Modal>
  {/if}
{/snippet}

<style>
  /* On a desktop each list scrolls by itself, so both stay in sight. */
  @media (width >= 64rem) {
    .scroller {
      max-height: max(18rem, 100dvh - 25rem);
      overflow-y: auto;
    }
  }
</style>
