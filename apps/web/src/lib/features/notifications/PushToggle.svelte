<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button } from '#lib/components/index.js'
  import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query'
  import { disablePush, enablePush, readPushState } from './push'

  const queryClient = useQueryClient()
  const queryKey = ['push-state']
  const state = createQuery(() => ({ queryKey, queryFn: readPushState }))

  const toggle = createMutation(() => ({
    mutationFn: (run: () => Promise<void>) => run(),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  }))
</script>

{#if toggle.error}
  <Alert tone="danger">{apiErrorMessage(toggle.error)}</Alert>
{/if}

{#if state.data === 'off' || state.data === 'on'}
  <Button
    variant="secondary"
    class="mb-3 w-full"
    disabled={toggle.isPending}
    onclick={() => {
      toggle.mutate(state.data === 'on' ? disablePush : enablePush)
    }}
  >
    {state.data === 'on' ? 'Desactivar avisos en este equipo' : 'Activar avisos en este equipo'}
  </Button>
{:else if state.data === 'blocked'}
  <p class="mb-3 text-sm text-muted">
    Tu navegador bloquea los avisos. Permítelos en los ajustes del sitio.
  </p>
{:else if state.data === 'unsupported'}
  <p class="mb-3 text-sm text-muted">
    Este navegador no admite avisos en el equipo. En iPhone, primero instala la aplicación.
  </p>
{/if}
