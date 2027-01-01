<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { ClassValue } from 'svelte/elements'

  interface Props {
    /** Accessible name of the trigger, which may be just an icon. */
    label: string
    trigger: Snippet
    triggerClass?: ClassValue
    panelClass?: ClassValue
    /** Exists only while it is open. Receives how to close it. */
    children: Snippet<[() => void]>
  }

  const { label, trigger, triggerClass, panelClass, children }: Props = $props()
  const id = $props.id()
  let panel = $state<HTMLElement>()
  let isOpen = $state(false)
</script>

<button type="button" class={triggerClass} aria-label={label} popovertarget={id}>
  {@render trigger()}
</button>
<div
  bind:this={panel}
  {id}
  class={['panel font-sans text-base', panelClass]}
  popover="auto"
  onbeforetoggle={(event) => {
    if (event.newState === 'open') isOpen = true
  }}
  ontoggle={(event) => {
    isOpen = event.newState === 'open'
  }}
>
  {#if isOpen}{@render children(() => panel?.hidePopover())}{/if}
</div>

<style>
  .panel {
    margin: auto;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-lg);
    background: var(--color-canvas);
    color: var(--color-ink);
    max-width: calc(100% - 0.5rem);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.2);
  }
  /* Without anchors it stays in the middle of the screen. */
  @supports (position-area: block-end) {
    .panel {
      inset: auto;
      margin: 0.25rem 0 0.25rem 0.5rem;
      position-area: block-end span-inline-start;
      position-try-fallbacks:
        flip-block,
        flip-inline,
        flip-block flip-inline;
    }
  }
</style>
