<script lang="ts">
  import type { Snippet } from 'svelte'
  import { buttonClass } from './button-class'
  import Dropdown from './Dropdown.svelte'

  interface Props {
    /** Accessible name: every row has the same three dots. */
    label: string
    /** Buttons. Receives how to close the menu. */
    children: Snippet<[() => void]>
  }

  const { label, children: actions }: Props = $props()
</script>

<Dropdown {label} triggerClass={['shrink-0', buttonClass('secondary', 'sm')]}>
  {#snippet trigger()}⋯{/snippet}
  {#snippet children(close: () => void)}
    <div class="flex flex-col items-stretch gap-2 p-2">{@render actions(close)}</div>
  {/snippet}
</Dropdown>
