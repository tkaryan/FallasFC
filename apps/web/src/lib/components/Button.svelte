<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'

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

<button
  {type}
  class={[
    'min-h-11 rounded-lg px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:opacity-60',
    variant === 'primary' ? 'bg-pitch text-white' : 'border border-line bg-surface text-ink',
    className,
  ]}
  {...rest}
>
  {@render children?.()}
</button>
