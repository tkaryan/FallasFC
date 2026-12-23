<script lang="ts">
  import Button from './Button.svelte'

  interface Props {
    label: string
    /** Accessible name, for lists where every button has the same label. */
    describe: string
    disabled?: boolean
    onconfirm: () => void
  }

  const { label, describe, disabled = false, onconfirm }: Props = $props()
  let isAsking = $state(false)
</script>

{#if isAsking}
  <span class="flex gap-2">
    <Button
      variant="secondary"
      class="text-danger"
      {disabled}
      onclick={() => {
        isAsking = false
        onconfirm()
      }}
    >
      Confirmar
    </Button>
    <Button variant="secondary" onclick={() => (isAsking = false)}>Cancelar</Button>
  </span>
{:else}
  <Button variant="secondary" aria-label={describe} {disabled} onclick={() => (isAsking = true)}>
    {label}
  </Button>
{/if}
