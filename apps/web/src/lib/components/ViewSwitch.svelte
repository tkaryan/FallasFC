<script lang="ts" generics="Id extends string">
  interface Props {
    label: string
    views: { id: Id; label: string }[]
    value: Id
  }

  /** Chooses what a phone shows. From `lg` everything fits, so it disappears. */
  let { label, views, value = $bindable() }: Props = $props()
</script>

<div class="mb-3 flex lg:hidden" role="group" aria-label={label}>
  {#each views as view (view.id)}
    <button
      type="button"
      class={[
        'min-h-11 flex-1 border-b-4 px-2 font-poster text-lg font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pitch',
        value === view.id ? 'border-pitch text-pitch' : 'border-line text-muted',
      ]}
      aria-pressed={value === view.id}
      onclick={() => {
        value = view.id
      }}
    >
      {view.label}
    </button>
  {/each}
</div>
