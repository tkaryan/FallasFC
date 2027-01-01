<script lang="ts">
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, buttonClass, ConfirmButton, QueryState } from '#lib/components/index.js'
  import type { UpdateMatch } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { isUpcoming, PARTICIPANT_LABELS, money, takesPlayers } from './labels'
  import SignUpForm from './SignUpForm.svelte'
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
</script>

{#if data}
  {@const upcoming = isUpcoming(data)}
  <div class="mt-4 grid items-start gap-x-10 gap-y-6 lg:grid-cols-2">
    <section aria-label="Datos del partido">
      <dl class="grid grid-cols-2 gap-4 break-words sm:grid-cols-4 lg:grid-cols-2">
        <div>
          <dt class="text-sm text-muted">Por persona</dt>
          <dd class="font-poster text-3xl font-bold">{money(data.pricePerPerson)}</dd>
        </div>
        <div>
          <dt class="text-sm text-muted">Cupos</dt>
          <dd class="font-poster text-3xl font-bold">
            {data.confirmedCount}/{data.maxParticipants}
          </dd>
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
    </section>

    <section
      class="space-y-2 empty:hidden lg:col-start-2 lg:row-span-2 lg:row-start-1"
      aria-label="Mi inscripción"
    >
      {#if action.error}<Alert tone="danger">{apiErrorMessage(action.error)}</Alert>{/if}
      {#if data.viewer.status}
        <Alert tone="success">Tu inscripción: {PARTICIPANT_LABELS[data.viewer.status]}.</Alert>
        {#if data.viewer.status === 'CONFIRMED' && !data.viewer.hasPaid && !data.viewer.canManage && Number(data.pricePerPerson) > 0}
          <!-- eslint-disable svelte/no-navigation-without-resolve -- same page: only the query changes -->
          <p>
            Falta tu pago. <a class="font-semibold underline" href="?ver=pagos">
              Enviar la captura
            </a>
          </p>
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
        {/if}
        {#if upcoming && data.status !== 'CANCELLED'}
          <ConfirmButton
            label="Salir del partido"
            describe="Salir del partido"
            disabled={action.isPending}
            onconfirm={() => {
              action.mutate(() => leaveMatch(matchId))
            }}
          />
        {/if}
      {:else if takesPlayers(data) && data.viewer.isMember && data.receiptMethods.length > 0 && !data.viewer.hasPaid}
        <h2>Inscribirme</h2>
        <p class="pb-2 text-muted">Paga tu cupo y adjunta la captura: con eso quedas inscrito.</p>
        <SignUpForm
          target={{ matchId }}
          match={data}
          maxGuests={Math.max(
            0,
            Math.min(
              data.guestLimit - data.viewer.guestsUsed,
              data.maxParticipants - data.confirmedCount - 1,
            ),
          )}
        />
      {:else if takesPlayers(data) && data.viewer.isMember}
        <Button
          class="w-full text-lg"
          disabled={action.isPending}
          onclick={() => {
            action.mutate(() => joinMatch(matchId))
          }}
        >
          {data.status === 'FULL' ? 'Entrar a la lista de espera' : 'Inscribirme'}
        </Button>
      {/if}
    </section>

    {#if data.viewer.canManage && data.status !== 'CANCELLED'}
      <section aria-labelledby="manage">
        <h2 id="manage" class="mb-3">Administrar</h2>
        {#if !data.recipient && Number(data.pricePerPerson) > 0}
          <p class="mb-3">
            Falta la cuenta que recibe los pagos: sin ella, nadie sabe a dónde yapear. Elígela en
            Editar.
          </p>
        {/if}
        <div class="flex flex-wrap gap-2">
          {#if data.status === 'DRAFT'}
            <Button
              disabled={action.isPending}
              onclick={() => {
                setStatus('OPEN')
              }}
            >
              Publicar
            </Button>
          {:else if takesPlayers(data)}
            <Button
              disabled={action.isPending}
              onclick={() => {
                setStatus('CLOSED')
              }}
            >
              Cerrar inscripciones
            </Button>
          {:else if data.status === 'CLOSED' && upcoming}
            <Button
              disabled={action.isPending}
              onclick={() => {
                setStatus('OPEN')
              }}
            >
              Reabrir inscripciones
            </Button>
          {/if}
          <a
            class={buttonClass('secondary')}
            href={resolve('/(app)/matches/[matchId]/edit', { matchId })}
          >
            {data.status === 'FINISHED' ? 'Ajustar costos' : 'Editar'}
          </a>
          {#if data.status !== 'DRAFT'}
            <ConfirmButton
              label={data.status === 'FINISHED' ? 'No se jugó' : 'Cancelar partido'}
              describe="Cancelar partido"
              disabled={action.isPending}
              onconfirm={() => {
                setStatus('CANCELLED')
              }}
            />
          {/if}
        </div>
        {#if data.status !== 'DRAFT' && data.status !== 'FINISHED'}
          <p class="mt-2 text-sm text-muted">
            Se cierra solo a la hora de inicio y se da por terminado a la hora de fin.
          </p>
        {/if}
      </section>
    {/if}
  </div>
{:else}
  <QueryState query={match} />
{/if}
