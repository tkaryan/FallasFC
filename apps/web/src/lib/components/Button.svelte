<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { buttonClass } from './button-class'

  interface Props extends HTMLButtonAttributes {
    variant?: 'primary' | 'secondary'
  }

  const {
    variant = 'primary',
    type = 'button',
    class: className,
    children,
    ...rest
  }: Props = $props()
</script>

<button {type} class={[buttonClass(variant), className]} {...rest}>
  {@render children?.()}
</button>
