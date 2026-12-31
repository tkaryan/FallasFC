<script lang="ts">
  import { RECEIPT_MAX_BYTES, RECEIPT_MIME_TYPES } from '@fallas-fc/contracts'

  interface Props {
    file: File | null
    /** Shown when the form was sent without an image. */
    error?: string | null
  }

  let { file = $bindable(), error = null }: Props = $props()
  const id = $props.id()
  let isTooLarge = $state(false)
  let preview = $state<string | null>(null)

  $effect(() => {
    if (!file) {
      preview = null
      return
    }
    const url = URL.createObjectURL(file)
    preview = url
    return () => {
      URL.revokeObjectURL(url)
    }
  })

  function choose(input: HTMLInputElement) {
    const chosen = input.files?.[0]
    // Cleared so that choosing the same file again also counts.
    input.value = ''
    if (!chosen) return
    isTooLarge = chosen.size > RECEIPT_MAX_BYTES
    file = isTooLarge ? null : chosen
  }

  const problem = $derived(isTooLarge ? 'La imagen pesa más de 5 MB.' : file ? null : error)
</script>

<div>
  <label
    class={[
      'flex min-h-20 cursor-pointer items-center gap-4 rounded-lg border-2 border-dashed bg-surface p-3 focus-within:outline-2 focus-within:outline-pitch',
      problem ? 'border-danger' : 'border-pitch',
    ]}
  >
    {#if preview}
      <img class="h-24 w-16 rounded-md object-cover object-top" src={preview} alt="" />
    {/if}
    <span>
      <span class="block font-semibold">
        {file ? 'Cambiar la captura' : 'Adjuntar captura del pago'}
      </span>
      <span class="text-sm text-muted">
        {file ? 'Lista para enviar' : 'PNG, JPG o WebP, hasta 5 MB'}
      </span>
    </span>
    <input
      class="sr-only"
      type="file"
      accept={RECEIPT_MIME_TYPES.join(',')}
      aria-describedby={problem ? `${id}-error` : undefined}
      onchange={(event) => {
        choose(event.currentTarget)
      }}
    />
  </label>
  {#if problem}<p id="{id}-error" class="mt-1 text-sm text-danger" role="alert">{problem}</p>{/if}
</div>
