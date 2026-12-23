<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button } from '#lib/components/index.js'
  import { RECEIPT_MAX_BYTES, RECEIPT_MIME_TYPES, type Payment } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { onDestroy } from 'svelte'
  import { downloadReceipt, paymentKeys, uploadReceipt } from './queries'

  const { matchId, payment }: { matchId: string; payment: Payment } = $props()
  const queryClient = useQueryClient()
  const inputId = $props.id()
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

{#if upload.error || view.error}
  <Alert tone="danger">{apiErrorMessage(upload.error ?? view.error)}</Alert>
{/if}
{#if tooLarge}<Alert tone="danger">La imagen pesa más de 5 MB.</Alert>{/if}

{#if payment.receiptIds.length === 0}
  <p class="text-sm text-muted">Sin comprobante</p>
{:else}
  <div class="mt-2 flex flex-wrap gap-2">
    {#each payment.receiptIds as receiptId, index (receiptId)}
      <Button
        variant="secondary"
        disabled={view.isPending}
        onclick={() => {
          view.mutate(receiptId)
        }}
      >
        Ver comprobante {index + 1}
      </Button>
    {/each}
  </div>
{/if}

{#if imageUrl}
  <img class="mt-2 w-full rounded-lg border border-line" src={imageUrl} alt="Comprobante" />
  <Button variant="secondary" class="mt-2" onclick={close}>Cerrar imagen</Button>
{/if}

{#if payment.canUpload}
  <label class="mt-2 block text-sm font-medium" for={inputId}>
    {upload.isPending ? 'Subiendo…' : 'Adjuntar comprobante (PNG, JPG o WebP)'}
  </label>
  <input
    id={inputId}
    class="min-h-11 w-full text-sm"
    type="file"
    accept={RECEIPT_MIME_TYPES.join(',')}
    disabled={upload.isPending}
    onchange={(event) => {
      choose(event.currentTarget)
    }}
  />
{/if}
