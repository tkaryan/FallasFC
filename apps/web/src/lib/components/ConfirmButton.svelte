<script lang="ts">
  import Button from './Button.svelte'
  import type { ButtonSize } from './button-class'

  interface Props {
    label: string
    /** Accessible name, for lists where every button has the same label. */
    describe: string
    size?: ButtonSize
    disabled?: boolean
    onconfirm: () => void
  }

  const { label, describe, size = 'md', disabled = false, onconfirm }: Props = $props()
  let isAsking = $state(false)
</script>

{#if isAsking}
  <span class="flex gap-2">
    <Button
      variant="secondary"
      {size}
      class="text-danger"
      {disabled}
      onclick={() => {
        isAsking = false
        onconfirm()
      }}
    >
      Confirmar
    </Button>
    <Button variant="secondary" {size} onclick={() => (isAsking = false)}>Cancelar</Button>
  </span>
{:else}
  <Button
    variant="secondary"
    {size}
    aria-label={describe}
    {disabled}
    onclick={() => (isAsking = true)}
  >
    {label}
  </Button>
{/if}
