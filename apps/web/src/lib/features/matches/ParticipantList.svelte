<script lang="ts">
  import { resolve } from '$app/paths'
  import type { Attendance } from '@fallas-fc/contracts'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, ConfirmButton, QueryState } from '#lib/components/index.js'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { PARTICIPANT_LABELS } from './labels'
  import {
    createParticipantsQuery,
    matchKeys,
    removeParticipant,
    markAttendance,
    createGuestLink,
  } from './queries'

  const { matchId }: { matchId: string } = $props()
  const queryClient = useQueryClient()
  const participants = createParticipantsQuery(() => matchId)

  const attendance = createMutation(() => ({
    mutationFn: ({ id, status }: { id: string; status: Attendance }) =>
      markAttendance(matchId, id, status),
    onSettled: () => queryClient.invalidateQueries({ queryKey: matchKeys.all }),
  }))
  const invite = createMutation(() => ({
    mutationFn: async (id: string) => {
      const { token } = await createGuestLink(matchId, id)
      return { id, url: location.origin + resolve('/invite') + '#' + token }
    },
  }))
  const remove = createMutation(() => ({
    mutationFn: (participantId: string) => removeParticipant(matchId, participantId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: matchKeys.all }),
  }))
</script>

<section class="mt-8" aria-labelledby="participants">
  <h2 id="participants" class="mb-3 text-lg font-semibold">Jugadores</h2>
  {#if attendance.error || invite.error}<Alert tone="danger">
      {apiErrorMessage(attendance.error ?? invite.error)}
    </Alert>{/if}
  {#if remove.error}<Alert tone="danger">{apiErrorMessage(remove.error)}</Alert>{/if}

  {#if participants.data}
    {#if participants.data.length === 0}
      <p class="text-muted">Todavía no hay inscritos.</p>
    {:else}
      <ol class="divide-y divide-line rounded-lg border border-line bg-surface">
        {#each participants.data as participant (participant.id)}
          <li class="flex flex-wrap items-center justify-between gap-3 p-3">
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
            {#if participant.canMarkAttendance}
              <div class="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  disabled={attendance.isPending || participant.status === 'ATTENDED'}
                  onclick={() => {
                    attendance.mutate({ id: participant.id, status: 'ATTENDED' })
                  }}
                >
                  Presente
                </Button>
                <Button
                  variant="secondary"
                  disabled={attendance.isPending || participant.status === 'ABSENT'}
                  onclick={() => {
                    attendance.mutate({ id: participant.id, status: 'ABSENT' })
                  }}
                >
                  Ausente
                </Button>
                {#if participant.status !== 'CONFIRMED'}<Button
                    variant="secondary"
                    disabled={attendance.isPending}
                    onclick={() => {
                      attendance.mutate({ id: participant.id, status: 'CONFIRMED' })
                    }}
                  >
                    Borrar marca
                  </Button>{/if}
              </div>
            {/if}
            {#if participant.canLinkGuest}
              <Button
                variant="secondary"
                disabled={invite.isPending}
                onclick={() => {
                  invite.mutate(participant.id)
                }}
              >
                Vincular cuenta
              </Button>
              {#if invite.data?.id === participant.id}<p class="w-full break-all">
                  Comparte solo con {participant.name}: {invite.data.url}
                </p>{/if}
            {/if}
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
