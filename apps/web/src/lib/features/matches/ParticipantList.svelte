<script lang="ts">
  import { resolve } from '$app/paths'
  import type { Attendance, Participant } from '@fallas-fc/contracts'
  import { apiErrorMessage } from '#lib/api/response.js'
  import {
    ActionMenu,
    Alert,
    Button,
    ConfirmButton,
    CopyLink,
    Modal,
    QueryState,
  } from '#lib/components/index.js'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import BringGuest from './BringGuest.svelte'
  import InviteLink from './InviteLink.svelte'
  import { PARTICIPANT_LABELS, takesPlayers } from './labels'
  import {
    createMatchQuery,
    createParticipantsQuery,
    matchKeys,
    removeParticipant,
    markAttendance,
    createGuestLink,
  } from './queries'

  const { matchId }: { matchId: string } = $props()
  const queryClient = useQueryClient()
  const match = createMatchQuery(() => matchId)
  const participants = createParticipantsQuery(() => matchId)

  const attendance = createMutation(() => ({
    mutationFn: ({ id, status }: { id: string; status: Attendance }) =>
      markAttendance(matchId, id, status),
    onSettled: () => queryClient.invalidateQueries({ queryKey: matchKeys.all }),
  }))
  const invite = createMutation(() => ({
    mutationFn: async ({ id, name }: Participant) => {
      const { token } = await createGuestLink(matchId, id)
      return { name, url: location.origin + resolve('/invite') + '#' + token }
    },
  }))
  const remove = createMutation(() => ({
    mutationFn: (participantId: string) => removeParticipant(matchId, participantId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: matchKeys.all }),
  }))
  const failure = $derived(attendance.error ?? invite.error ?? remove.error)

  const MARKS = [
    { status: 'ATTENDED', label: 'Asistió' },
    { status: 'ABSENT', label: 'Faltó' },
  ] as const

  /** The marks already say it when they are there. */
  const details = ({ status, invitedByName, canMarkAttendance }: Participant) =>
    [
      canMarkAttendance ? null : PARTICIPANT_LABELS[status],
      invitedByName && `invitado de ${invitedByName}`,
    ]
      .filter(Boolean)
      .join(' · ')
</script>

<section class="flex flex-col lg:max-h-full" aria-labelledby="participants">
  <div class="mb-2 flex flex-wrap items-center gap-2">
    <h2 id="participants" class="mr-auto">
      Jugadores
      {#if match.data}{match.data.confirmedCount}/{match.data.maxParticipants}{/if}
    </h2>
    {#if match.data && takesPlayers(match.data) && match.data.viewer.isMember}
      <BringGuest match={match.data} />
      <InviteLink match={match.data} />
    {/if}
  </div>
  {#if failure}<div class="mb-2"><Alert tone="danger">{apiErrorMessage(failure)}</Alert></div>{/if}

  {#if participants.data}
    {#if participants.data.length === 0}
      <p class="text-muted">Todavía no hay inscritos.</p>
    {:else}
      <ol
        class="min-h-0 overflow-y-auto rounded-lg border border-line bg-surface lg:grid lg:auto-rows-max lg:grid-cols-2"
      >
        {#each participants.data as participant, index (participant.id)}
          <li
            class="-mt-px flex min-h-11 items-center gap-2 border-t border-line px-2 py-1 lg:odd:border-r"
          >
            <span class="w-6 shrink-0 text-right text-sm text-muted" aria-hidden="true">
              {index + 1}
            </span>
            <span class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 leading-tight">
              <span class="font-medium wrap-anywhere">
                {participant.name}{participant.isSelf ? ' (tú)' : ''}
              </span>
              <span class="text-sm text-muted">{details(participant)}</span>
            </span>
            {#if participant.canMarkAttendance}
              <span class="flex shrink-0" role="group" aria-label="Asistencia">
                {#each MARKS as mark (mark.status)}
                  {@const isMarked = participant.status === mark.status}
                  <button
                    type="button"
                    class={[
                      'min-h-9 border px-2 text-sm font-semibold first:rounded-l-lg last:rounded-r-lg last:border-l-0 focus-visible:outline-2 focus-visible:outline-pitch disabled:opacity-60 pointer-coarse:min-h-11',
                      isMarked ? 'border-pitch bg-pitch text-white' : 'border-line bg-surface',
                    ]}
                    aria-label="{mark.label}: {participant.name}"
                    aria-pressed={isMarked}
                    disabled={attendance.isPending}
                    onclick={() => {
                      // Pressing the active mark again clears it.
                      const status = isMarked ? 'CONFIRMED' : mark.status
                      attendance.mutate({ id: participant.id, status })
                    }}
                  >
                    {mark.label}
                  </button>
                {/each}
              </span>
            {/if}
            {#if participant.canLinkGuest || participant.canRemove}
              <ActionMenu label="Opciones de {participant.name}">
                {#snippet children(close: () => void)}
                  {#if participant.canLinkGuest}
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={invite.isPending}
                      onclick={() => {
                        close()
                        invite.mutate(participant)
                      }}
                    >
                      Vincular cuenta
                    </Button>
                  {/if}
                  {#if participant.canRemove}
                    <ConfirmButton
                      label="Quitar"
                      describe="Quitar a {participant.name}"
                      size="sm"
                      disabled={remove.isPending}
                      onconfirm={() => {
                        close()
                        remove.mutate(participant.id)
                      }}
                    />
                  {/if}
                {/snippet}
              </ActionMenu>
            {/if}
          </li>
        {/each}
      </ol>
    {/if}
  {:else}
    <QueryState query={participants} />
  {/if}
</section>

{#if invite.data}
  <Modal
    title="Vincular cuenta"
    lightDismiss
    onclose={() => {
      invite.reset()
    }}
  >
    <p class="mb-3">Comparte este enlace solo con {invite.data.name}.</p>
    <CopyLink url={invite.data.url} />
  </Modal>
{/if}
