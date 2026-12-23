<script lang="ts">
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, ConfirmButton, QueryState } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import type { UpdateMatch } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import GuestForm from './GuestForm.svelte'
  import InviteLink from './InviteLink.svelte'
  import { MATCH_STATUS_LABELS, PARTICIPANT_LABELS, money } from './labels'
  import ParticipantList from './ParticipantList.svelte'
  import { createMatchQuery, joinMatch, leaveMatch, matchKeys, updateMatch } from './queries'

  const { matchId }: { matchId: string } = $props()
  const queryClient = useQueryClient()
  const match = createMatchQuery(() => matchId)

  const data = $derived(match.data)

  const action = createMutation(() => ({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: matchKeys.all }),
  }))

  const setStatus = (status: NonNullable<UpdateMatch['status']>) => {
    action.mutate(() => updateMatch(matchId, { status }))
  }
  const isUpcoming = $derived(
    match.data !== undefined && Date.parse(match.data.startsAt) > Date.now(),
  )
  const takesPlayers = $derived(
    isUpcoming && (match.data?.status === 'OPEN' || match.data?.status === 'FULL'),
  )
  const isOver = $derived(match.data?.status === 'FINISHED' || match.data?.status === 'CANCELLED')
</script>

{#if data}
  {#if data.viewer.isMember}
    <a class="underline" href={resolve('/(app)/teams/[teamId]', { teamId: data.teamId })}>
      {data.teamName}
    </a>
  {/if}
  <h1 class="mt-2 text-2xl font-bold">{data.name}</h1>
  <p class="text-muted">{MATCH_STATUS_LABELS[data.status]}</p>

  <dl class="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-line bg-surface p-3">
    <div class="col-span-2">
      <dt class="text-sm text-muted">Cuándo</dt>
      <dd>{formatDateTime(data.startsAt)}</dd>
    </div>
    <div class="col-span-2">
      <dt class="text-sm text-muted">Cancha</dt>
      <dd>
        {data.venueName}
        {#if data.venueUrl}
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
          ·
          <a class="underline" href={data.venueUrl} target="_blank" rel="noreferrer external">
            Mapa
          </a>
        {/if}
      </dd>
    </div>
    <div>
      <dt class="text-sm text-muted">Precio por persona</dt>
      <dd>{money(data.pricePerPerson)}</dd>
    </div>
    <div>
      <dt class="text-sm text-muted">Cupos</dt>
      <dd>{data.confirmedCount} de {data.maxParticipants}</dd>
    </div>
    {#if data.recipient}
      <div class="col-span-2">
        <dt class="text-sm text-muted">Pagar a</dt>
        <dd>
          {data.recipient.holderName} · {data.recipient.provider === 'YAPE' ? 'Yape' : 'Plin'}
          {data.recipient.phone}
        </dd>
      </div>
    {/if}
  </dl>

  {#if action.error}<div class="mt-4">
      <Alert tone="danger">{apiErrorMessage(action.error)}</Alert>
    </div>{/if}

  <div class="mt-4 space-y-2">
    {#if data.viewer.status}
      <Alert tone="success">Tu inscripción: {PARTICIPANT_LABELS[data.viewer.status]}.</Alert>
      {#if isUpcoming && !isOver}
        <ConfirmButton
          label="Salir del partido"
          describe="Salir del partido"
          disabled={action.isPending}
          onconfirm={() => {
            action.mutate(() => leaveMatch(matchId))
          }}
        />
      {/if}
    {:else if takesPlayers && data.viewer.isMember}
      <Button
        class="w-full"
        disabled={action.isPending}
        onclick={() => {
          action.mutate(() => joinMatch(matchId))
        }}
      >
        {data.status === 'FULL' ? 'Entrar a la lista de espera' : 'Inscribirme'}
      </Button>
    {/if}
  </div>

  <ParticipantList {matchId} />

  {#if takesPlayers && data.viewer.isMember}
    {#if data.viewer.guestsUsed < data.guestLimit}
      <GuestForm {matchId} />
    {/if}
    <InviteLink match={data} />
  {/if}

  {#if data.viewer.canManage && !isOver}
    <section class="mt-8" aria-labelledby="manage">
      <h2 id="manage" class="mb-3 text-lg font-semibold">Administrar</h2>
      <div class="flex flex-wrap gap-2">
        <a
          class="flex min-h-11 items-center rounded-lg border border-line bg-surface px-4 font-medium"
          href={resolve('/(app)/matches/[matchId]/edit', { matchId })}
        >
          Editar
        </a>
        {#if data.status === 'DRAFT'}
          <Button
            disabled={action.isPending}
            onclick={() => {
              setStatus('OPEN')
            }}
          >
            Publicar
          </Button>
        {:else if data.status === 'CLOSED'}
          <Button
            disabled={action.isPending}
            onclick={() => {
              setStatus('FINISHED')
            }}
          >
            Finalizar
          </Button>
        {:else}
          <Button
            disabled={action.isPending}
            onclick={() => {
              setStatus('CLOSED')
            }}
          >
            Cerrar inscripciones
          </Button>
        {/if}
        {#if data.status !== 'DRAFT'}
          <ConfirmButton
            label="Cancelar partido"
            describe="Cancelar partido"
            disabled={action.isPending}
            onconfirm={() => {
              setStatus('CANCELLED')
            }}
          />
        {/if}
      </div>
    </section>
  {/if}
{:else}
  <QueryState query={match} />
{/if}
