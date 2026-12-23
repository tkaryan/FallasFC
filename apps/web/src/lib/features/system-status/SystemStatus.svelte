<script lang="ts">
  import { formatDateTime } from '#lib/utils/date.js'
  import { createQuery } from '@tanstack/svelte-query'
  import { getSystemStatus } from './get-system-status'

  const status = createQuery(() => ({
    queryKey: ['system-status'],
    queryFn: getSystemStatus,
  }))
</script>

{#snippet row(label: string, isUp: boolean)}
  <li class="flex items-center justify-between py-3">
    <span>{label}</span>
    <span class={['font-medium', isUp ? 'text-success' : 'text-danger']}>
      {isUp ? 'Disponible' : 'No disponible'}
    </span>
  </li>
{/snippet}

<section class="rounded-xl border border-line bg-surface p-5" aria-labelledby="status-title">
  <h2 id="status-title" class="text-lg font-semibold">Estado del sistema</h2>

  <div aria-live="polite">
    {#if status.isPending}
      <p class="py-3 text-muted">Comprobando servicios…</p>
    {:else if status.isError}
      <p class="py-3 text-danger">
        No se pudo conectar con la API. Verifica que esté en ejecución.
      </p>
    {:else}
      <ul class="divide-y divide-line">
        {@render row('API', true)}
        {@render row('Base de datos', status.data.database === 'up')}
      </ul>
      <p class="text-sm text-muted">
        Última comprobación: {formatDateTime(status.data.checkedAt)}
      </p>
    {/if}
  </div>

  <button
    type="button"
    class="mt-4 min-h-11 w-full rounded-lg bg-pitch px-4 font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:opacity-60"
    disabled={status.isFetching}
    onclick={() => void status.refetch()}
  >
    {status.isFetching ? 'Comprobando…' : 'Volver a comprobar'}
  </button>
</section>
