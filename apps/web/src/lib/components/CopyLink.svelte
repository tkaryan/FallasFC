<script lang="ts">
  import { createMutation } from '@tanstack/svelte-query'
  import Button from './Button.svelte'

  const { url }: { url: string } = $props()
  const copy = createMutation(() => ({
    mutationFn: (text: string) => navigator.clipboard.writeText(text),
  }))
</script>

<p class="rounded-lg border border-line bg-surface p-3 text-sm break-all">{url}</p>
<Button
  variant="secondary"
  class="mt-2"
  onclick={() => {
    copy.mutate(url)
  }}
>
  {copy.isSuccess ? 'Enlace copiado' : 'Copiar enlace'}
</Button>
