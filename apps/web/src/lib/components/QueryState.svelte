<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import Alert from './Alert.svelte'
  import Button from './Button.svelte'

  interface Props {
    query: { isError: boolean; isFetching: boolean; error: unknown; refetch: () => unknown }
  }

  const { query }: Props = $props()
</script>

<!-- Loading and error states of a query that has no data yet. -->
{#if query.isError}
  <Alert tone="danger">{apiErrorMessage(query.error)}</Alert>
  <Button class="mt-4 w-full" disabled={query.isFetching} onclick={() => void query.refetch()}>
    Reintentar
  </Button>
{:else}
  <p class="text-muted" role="status">Cargando…</p>
{/if}
