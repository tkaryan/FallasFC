<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, ConfirmButton, QueryState } from '#lib/components/index.js'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { PARTICIPANT_LABELS } from './labels'
  import { createParticipantsQuery, matchKeys, removeParticipant } from './queries'

  const { matchId }: { matchId: string } = $props()
  const queryClient = useQueryClient()
  const participants = createParticipantsQuery(() => matchId)

  const remove = createMutation(() => ({
    mutationFn: (participantId: string) => removeParticipant(matchId, participantId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: matchKeys.all }),
  }))
</script>

<section class="mt-8" aria-labelledby="participants">
  <h2 id="participants" class="mb-3 text-lg font-semibold">Jugadores</h2>
  {#if remove.error}<Alert tone="danger">{apiErrorMessage(remove.error)}</Alert>{/if}

  {#if participants.data}
    {#if participants.data.length === 0}
      <p class="text-muted">Todavía no hay inscritos.</p>
    {:else}
      <ol class="divide-y divide-line rounded-lg border border-line bg-surface">
        {#each participants.data as participant (participant.id)}
          <li class="flex items-center justify-between gap-3 p-3">
            <span>
              <span class="block font-medium">
                {participant.name}{participant.isSelf ? ' (tú)' : ''}
              </span>
              <span class="text-sm text-muted">
                {PARTICIPANT_LABELS[participant.status]}{participant.invitedByName
                  ? ` · invitado de ${participant.invitedByName}`
                  : ''}
              </span>
            </span>
            {#if participant.canRemove}
              <ConfirmButton
                label="Quitar"
                describe="Quitar a {participant.name}"
                disabled={remove.isPending}
                onconfirm={() => {
                  remove.mutate(participant.id)
                }}
              />
            {/if}
          </li>
        {/each}
      </ol>
    {/if}
  {:else}
    <QueryState query={participants} />
  {/if}
</section>
