<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { buttonClass, type ButtonSize, type ButtonVariant } from './button-class'

  interface Props extends HTMLButtonAttributes {
    variant?: ButtonVariant
    size?: ButtonSize
  }

  const {
    variant = 'primary',
    size = 'md',
    type = 'button',
    class: className,
    children,
    ...rest
  }: Props = $props()
</script>

<button {type} class={[buttonClass(variant, size), className]} {...rest}>
  {@render children?.()}
</button>
