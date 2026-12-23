<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements'

  interface Props extends HTMLInputAttributes {
    label: string
    value: string
    hint?: string
    error?: string | undefined
  }

  let { label, value = $bindable(), hint, error, ...rest }: Props = $props()
  const id = $props.id()
</script>

<div>
  <label for={id} class="block font-medium">{label}</label>
  <input
    {id}
    bind:value
    class={[
      'mt-1 min-h-11 w-full rounded-lg border bg-surface px-3 focus-visible:outline-2 focus-visible:outline-pitch',
      error ? 'border-danger' : 'border-line',
    ]}
    aria-invalid={error ? true : undefined}
    aria-describedby={error || hint ? `${id}-help` : undefined}
    {...rest}
  />
  {#if error || hint}
    <p id="{id}-help" class={['mt-1 text-sm', error ? 'text-danger' : 'text-muted']}>
      {error ?? hint}
    </p>
  {/if}
</div>
