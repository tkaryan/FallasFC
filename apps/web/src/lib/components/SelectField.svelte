<script lang="ts">
  interface Props {
    label: string
    value: string
    name: string
    options: Record<string, string>
    error?: string | undefined
  }

  let { label, value = $bindable(), name, options, error }: Props = $props()
  const id = $props.id()
</script>

<div>
  <label for={id} class="block font-medium">{label}</label>
  <select
    {id}
    {name}
    bind:value
    class="mt-1 min-h-11 w-full rounded-lg border border-line bg-surface px-3 focus-visible:outline-2 focus-visible:outline-pitch"
  >
    {#each Object.entries(options) as [option, text] (option)}
      <option value={option}>{text}</option>
    {/each}
  </select>
  {#if error}<p class="mt-1 text-sm text-danger">{error}</p>{/if}
</div>
