<script lang="ts">
  import type { Snippet } from 'svelte'
  import Button from './Button.svelte'

  interface Props {
    title: string
    /** Tapping outside also closes it. Only when there is nothing typed to lose. */
    lightDismiss?: boolean
    onclose: () => void
    /** Receives how to close it, for example when a form was sent. */
    children: Snippet<[() => void]>
  }

  /** Open while it is rendered: wrap it in an `{#if}`. */
  const { title, lightDismiss = false, onclose, children }: Props = $props()
  const id = $props.id()
  let dialog = $state<HTMLDialogElement>()

  // Through the element, so that the browser gives the focus back to the opener.
  const close = () => {
    dialog?.close()
  }

  $effect(() => {
    dialog?.showModal()
  })
</script>

<dialog
  bind:this={dialog}
  class="m-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-lg bg-canvas p-4 text-ink backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-pitch-deep/60 max-sm:mb-0 max-sm:max-w-none sm:p-6"
  aria-labelledby="{id}-title"
  closedby={lightDismiss ? 'any' : 'closerequest'}
  {onclose}
>
  <div class="mb-4 flex items-start justify-between gap-3">
    <h2
      id="{id}-title"
      class="font-poster text-2xl leading-tight font-extrabold text-pitch uppercase italic"
    >
      {title}
    </h2>
    <Button variant="secondary" size="sm" onclick={close}>Cerrar</Button>
  </div>
  {@render children(close)}
</dialog>
