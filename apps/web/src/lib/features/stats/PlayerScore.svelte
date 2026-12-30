<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button } from '#lib/components/index.js'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { recordStats, statsKeys } from './queries'

  interface Props {
    matchId: string
    player: { participantId: string; name: string; goals: number; assists: number }
  }

  const { matchId, player }: Props = $props()
  const queryClient = useQueryClient()
  const save = createMutation(() => ({
    mutationFn: (values: { goals: number; assists: number }) =>
      recordStats(matchId, player.participantId, values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: statsKeys.all }),
  }))
  const fields = [
    { key: 'goals', label: 'Goles' },
    { key: 'assists', label: 'Asistencias' },
  ] as const

  function change(key: 'goals' | 'assists', step: number) {
    const values = { goals: player.goals, assists: player.assists }
    values[key] += step
    save.mutate(values)
  }
</script>

<div class="flex w-full flex-wrap gap-x-6 gap-y-2">
  {#each fields as field (field.key)}
    <div class="flex items-center gap-2" role="group" aria-label="{field.label} de {player.name}">
      <span class="w-24 text-sm text-muted">{field.label}</span>
      <Button
        variant="secondary"
        class="w-11 px-0"
        aria-label="Restar a {field.label.toLowerCase()} de {player.name}"
        disabled={save.isPending || player[field.key] === 0}
        onclick={() => {
          change(field.key, -1)
        }}
      >
        −
      </Button>
      <output class="w-6 text-center font-semibold">{player[field.key]}</output>
      <Button
        variant="secondary"
        class="w-11 px-0"
        aria-label="Sumar a {field.label.toLowerCase()} de {player.name}"
        disabled={save.isPending || player[field.key] >= 30}
        onclick={() => {
          change(field.key, 1)
        }}
      >
        +
      </Button>
    </div>
  {/each}
</div>
{#if save.error}<Alert tone="danger">{apiErrorMessage(save.error)}</Alert>{/if}
