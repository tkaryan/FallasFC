<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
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
  import type { Team, TeamMember } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { createProfileQuery } from '../profile/index.js'
  import AddMemberForm from './AddMemberForm.svelte'
  import { ROLE_LABELS } from './labels'
  import {
    deleteTeam,
    transferOwnership,
    inviteToTeam,
    createMembersQuery,
    removeMember,
    setMemberRole,
    teamKeys,
  } from './queries'

  const { team }: { team: Team } = $props()

  const queryClient = useQueryClient()
  const profile = createProfileQuery()
  const members = createMembersQuery(() => team.id)

  const refresh = () => queryClient.invalidateQueries({ queryKey: teamKeys.members(team.id) })
  const isSelf = (member: TeamMember) => member.playerId === profile.data?.playerId

  const change = createMutation(() => ({
    mutationFn: ({ id, role }: { id: string; role: 'ADMIN' | 'MEMBER' }) =>
      setMemberRole(team.id, id, role),
    onSettled: refresh,
  }))

  const remove = createMutation(() => ({
    mutationFn: (member: TeamMember) => removeMember(team.id, member.id),
    onSuccess: async (_, member) => {
      if (!isSelf(member)) {
        await refresh()
        return
      }
      // The user left: nothing of this team can be read any more.
      await goto(resolve('/'))
      queryClient.removeQueries({ queryKey: teamKeys.one(team.id) })
      await queryClient.invalidateQueries({ queryKey: teamKeys.all, exact: true })
    },
  }))

  const canRemove = (member: TeamMember) =>
    member.role !== 'OWNER' &&
    (isSelf(member) || team.role === 'OWNER' || (team.role === 'ADMIN' && member.role === 'MEMBER'))
  const transfer = createMutation(() => ({
    mutationFn: (id: string) => transferOwnership(team.id, id),
    onSuccess: () => queryClient.invalidateQueries(),
  }))
  const deletion = createMutation(() => ({
    mutationFn: () => deleteTeam(team.id),
    onSuccess: async () => {
      await goto(resolve('/'))
      queryClient.clear()
    },
  }))
  const invitation = createMutation(() => ({
    mutationFn: async () =>
      location.origin + resolve('/invite') + '#team:' + (await inviteToTeam(team.id)).token,
  }))
  const failure = $derived(transfer.error ?? deletion.error ?? change.error ?? remove.error)
  const canPromote = (member: TeamMember) => team.role === 'OWNER' && member.role !== 'OWNER'
  let openModal = $state<'add' | 'link' | null>(null)
</script>

<section class="mt-4" aria-labelledby="members">
  <div class="mb-3 flex flex-wrap items-center gap-2">
    <h2 id="members" class="mr-auto">Integrantes</h2>
    {#if team.role !== 'MEMBER'}
      <Button
        size="sm"
        onclick={() => {
          openModal = 'add'
        }}
      >
        + Integrante
      </Button>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Enlace para un integrante"
        onclick={() => {
          openModal = 'link'
          invitation.mutate()
        }}
      >
        Enlace
      </Button>
    {/if}
  </div>
  {#if failure}<div class="mb-2"><Alert tone="danger">{apiErrorMessage(failure)}</Alert></div>{/if}

  {#if members.data}
    <ul class="grid gap-2 lg:grid-cols-2">
      {#each members.data as member (member.id)}
        <li
          class="flex min-h-12 items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1"
        >
          <span class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 leading-tight">
            <a
              class="py-1 font-medium wrap-anywhere underline decoration-line underline-offset-4"
              href={resolve('/(app)/players/[playerId]', { playerId: member.playerId })}
            >
              {member.nickname ?? member.fullName}
            </a>
            <span class="text-sm wrap-anywhere text-muted">
              {ROLE_LABELS[member.role]}{member.email ? ` · ${member.email}` : ''}
            </span>
          </span>
          {#if canRemove(member) || canPromote(member)}
            <ActionMenu label="Opciones de {member.fullName}">
              {#snippet children(close: () => void)}
                {#if canPromote(member)}
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={change.isPending}
                    onclick={() => {
                      close()
                      const role = member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'
                      change.mutate({ id: member.id, role })
                    }}
                  >
                    {member.role === 'ADMIN' ? 'Quitar administrador' : 'Hacer administrador'}
                  </Button>
                  <ConfirmButton
                    label="Transferir propiedad"
                    describe={'Transferir la propiedad a ' + member.fullName}
                    size="sm"
                    disabled={transfer.isPending}
                    onconfirm={() => {
                      close()
                      transfer.mutate(member.id)
                    }}
                  />
                {/if}
                {#if canRemove(member)}
                  <ConfirmButton
                    label={isSelf(member) ? 'Salir del equipo' : 'Quitar'}
                    describe={isSelf(member) ? 'Salir del equipo' : `Quitar a ${member.fullName}`}
                    size="sm"
                    disabled={remove.isPending}
                    onconfirm={() => {
                      close()
                      remove.mutate(member)
                    }}
                  />
                {/if}
              {/snippet}
            </ActionMenu>
          {/if}
        </li>
      {/each}
    </ul>
  {:else}
    <QueryState query={members} />
  {/if}

  {#if team.role === 'OWNER'}
    <div class="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-3">
      <ConfirmButton
        label="Eliminar equipo"
        describe="Eliminar equipo"
        size="sm"
        disabled={deletion.isPending}
        onconfirm={() => {
          deletion.mutate()
        }}
      />
      <p class="text-sm text-muted">Quita el acceso a todos sus integrantes y partidos.</p>
    </div>
  {/if}
</section>

{#if openModal}
  <Modal
    title={openModal === 'add' ? 'Agregar integrante' : 'Enlace para un integrante'}
    lightDismiss={openModal === 'link'}
    onclose={() => {
      openModal = null
    }}
  >
    {#snippet children(close: () => void)}
      {#if openModal === 'add'}
        <AddMemberForm teamId={team.id} onsuccess={close} />
      {:else if invitation.data}
        <p class="mb-3 text-muted">Sirve una sola vez y vence a los siete días.</p>
        <CopyLink url={invitation.data} />
      {:else if invitation.error}
        <Alert tone="danger">{apiErrorMessage(invitation.error)}</Alert>
      {:else}
        <p class="text-muted" role="status">Creando el enlace…</p>
      {/if}
    {/snippet}
  </Modal>
{/if}
