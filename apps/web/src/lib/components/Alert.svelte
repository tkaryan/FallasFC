<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    tone: 'success' | 'danger'
    children: Snippet
  }

  const { tone, children }: Props = $props()
</script>

<div
  role={tone === 'danger' ? 'alert' : 'status'}
  class={[
    'rounded-lg border bg-surface p-3',
    tone === 'danger' ? 'border-danger text-danger' : 'border-success text-success',
  ]}
>
  {@render children()}
</div>
