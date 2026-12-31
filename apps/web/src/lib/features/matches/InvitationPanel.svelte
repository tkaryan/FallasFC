<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { page } from '$app/state'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, QueryState, buttonClass } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query'
  import { onMount } from 'svelte'
  import { acceptTeamInvitation } from '../teams/index.js'
  import { session } from '../auth/index.js'
  import { money } from './labels'
  import { forgetInvitation, pendingInvitation, rememberInvitation } from './pending-invitation'
  import { acceptInvitation, matchKeys, previewInvitation } from './queries'
  import SignUpForm from './SignUpForm.svelte'

  const queryClient = useQueryClient()
  let token = $state<string | null>(null)
  let isRead = $state(false)

  onMount(() => {
    const fromLink = page.url.hash.slice(1)
    if (fromLink) rememberInvitation(fromLink)
    token = fromLink || pendingInvitation()
    isRead = true
  })

  const preview = createQuery(() => ({
    queryKey: ['invitation', token],
    queryFn: () => previewInvitation(token ?? ''),
    enabled: token !== null && !token.startsWith('team:') && session.status === 'authenticated',
    retry: false,
  }))

  async function enter(match: { id: string }) {
    forgetInvitation()
    await queryClient.invalidateQueries({ queryKey: matchKeys.all })
    await goto(resolve('/(app)/matches/[matchId]', { matchId: match.id }))
  }

  const accept = createMutation(() => ({
    mutationFn: () => acceptInvitation(token ?? ''),
    onSuccess: enter,
  }))

  const teamAccept = createMutation(() => ({
    mutationFn: () => acceptTeamInvitation(token?.slice(5) ?? ''),
    onSuccess: async (team) => {
      forgetInvitation()
      await queryClient.invalidateQueries()
      await goto(resolve('/(app)/teams/[teamId]', { teamId: team.id }))
    },
  }))
  function dismiss() {
    forgetInvitation()
    void goto(resolve('/'))
  }
</script>

<h1 class="mb-4 text-2xl font-bold">Invitación</h1>

{#if isRead && !token}
  <p class="text-muted">No hay ninguna invitación pendiente.</p>
{:else if session.status === 'anonymous'}
  <p>
    Te invitaron a {token?.startsWith('team:') ? 'un equipo' : 'un partido'}. Para aceptar necesitas
    una cuenta.
  </p>
  <a class={['mt-4 w-full', buttonClass()]} href={resolve('/(auth)/sign-up')}> Crear cuenta </a>
  <p class="mt-4">
    ¿Ya tienes cuenta? <a class="underline" href={resolve('/(auth)/sign-in')}>Ingresa</a>
  </p>
{:else if token?.startsWith('team:') && session.status === 'authenticated'}
  <p class="mb-3">Te invitaron a formar parte del equipo.</p>
  {#if teamAccept.error}<Alert tone="danger">{apiErrorMessage(teamAccept.error)}</Alert>{/if}
  <Button
    disabled={teamAccept.isPending}
    onclick={() => {
      teamAccept.mutate()
    }}
  >
    Unirme al equipo
  </Button>
  <Button variant="secondary" onclick={dismiss}>Descartar</Button>
{:else if preview.data}
  <p>
    {preview.data.linksGuest
      ? 'Vincula tu cuenta al cupo que ya reservó ' + preview.data.inviterName
      : preview.data.inviterName + ' te invita a jugar con ' + preview.data.teamName}.
  </p>
  <div class="mt-4 rounded-lg border border-line bg-surface p-3">
    <p class="font-medium">{preview.data.matchName}</p>
    <p class="text-sm text-muted">
      {formatDateTime(preview.data.startsAt)} · {preview.data.venueName}
    </p>
    <p class="text-sm text-muted">{money(preview.data.pricePerPerson)} por persona</p>
  </div>
  {#if accept.error}<div class="mt-4">
      <Alert tone="danger">{apiErrorMessage(accept.error)}</Alert>
    </div>{/if}
  {#if preview.data.receiptMethods.length > 0 && token}
    <div class="mt-4">
      <SignUpForm target={{ token }} match={preview.data} onsuccess={enter} />
    </div>
  {/if}
  <div class="mt-4 flex gap-2">
    {#if preview.data.receiptMethods.length === 0}<Button
        disabled={accept.isPending}
        onclick={() => {
          accept.mutate()
        }}
      >
        {preview.data.linksGuest ? 'Vincular mi cuenta' : 'Apuntarme'}
      </Button>{/if}
    <Button variant="secondary" onclick={dismiss}>Ahora no</Button>
  </div>
{:else}
  <QueryState query={preview} />
  {#if preview.isError}
    <Button variant="secondary" class="mt-2 w-full" onclick={dismiss}>Descartar</Button>
  {/if}
{/if}
