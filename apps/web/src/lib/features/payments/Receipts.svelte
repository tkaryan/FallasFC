<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, buttonClass, Modal } from '#lib/components/index.js'
  import { RECEIPT_MAX_BYTES, RECEIPT_MIME_TYPES, type Payment } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { onDestroy } from 'svelte'
  import { downloadReceipt, paymentKeys, uploadReceipt } from './queries'

  const { matchId, payment }: { matchId: string; payment: Payment } = $props()
  const queryClient = useQueryClient()
  let tooLarge = $state(false)
  let imageUrl = $state<string | null>(null)

  const upload = createMutation(() => ({
    mutationFn: (file: File) => uploadReceipt(payment.id, file),
    onSettled: () => queryClient.invalidateQueries({ queryKey: paymentKeys.match(matchId) }),
  }))

  // Images are private: they are downloaded with the session and shown from memory.
  const view = createMutation(() => ({
    mutationFn: downloadReceipt,
    onSuccess: (blob) => {
      close()
      imageUrl = URL.createObjectURL(blob)
    },
  }))

  function close() {
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    imageUrl = null
  }
  onDestroy(close)

  function choose(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    tooLarge = file.size > RECEIPT_MAX_BYTES
    if (!tooLarge) upload.mutate(file)
  }
</script>

{#each payment.receiptIds as receiptId, index (receiptId)}
  <Button
    variant="secondary"
    size="sm"
    disabled={view.isPending}
    onclick={() => {
      view.mutate(receiptId)
    }}
  >
    Ver comprobante {payment.receiptIds.length > 1 ? index + 1 : ''}
  </Button>
{/each}

{#if payment.canUpload}
  <label
    class={[
      'relative cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-pitch',
      buttonClass('secondary', 'sm'),
    ]}
  >
    {upload.isPending ? 'Subiendo…' : 'Adjuntar comprobante'}
    <input
      class="sr-only"
      type="file"
      accept={RECEIPT_MIME_TYPES.join(',')}
      disabled={upload.isPending}
      onchange={(event) => {
        choose(event.currentTarget)
      }}
    />
  </label>
{/if}

{#if upload.error || view.error}
  <Alert tone="danger">{apiErrorMessage(upload.error ?? view.error)}</Alert>
{/if}
{#if tooLarge}<Alert tone="danger">La imagen pesa más de 5 MB.</Alert>{/if}

{#if imageUrl}
  <Modal title="Comprobante" lightDismiss onclose={close}>
    <img
      class="mx-auto max-h-[70dvh] rounded-lg border border-line"
      src={imageUrl}
      alt="Comprobante"
    />
  </Modal>
{/if}
