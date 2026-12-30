<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, ConfirmButton, QueryState } from '#lib/components/index.js'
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
  const failure = $derived(
    transfer.error ?? deletion.error ?? invitation.error ?? change.error ?? remove.error,
  )
</script>

<section class="mt-8" aria-labelledby="members">
  <h2 id="members" class="mb-3">Integrantes</h2>
  {#if failure}<Alert tone="danger">{apiErrorMessage(failure)}</Alert>{/if}

  {#if members.data}
    <ul class="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
      {#each members.data as member (member.id)}
        <li class="p-3">
          <a
            class="inline-flex min-h-11 items-center font-medium underline decoration-line underline-offset-4"
            href={resolve('/(app)/players/[playerId]', { playerId: member.playerId })}
          >
            {member.nickname ?? member.fullName}
          </a>
          <p class="text-sm text-muted">
            {ROLE_LABELS[member.role]}{member.email ? ` · ${member.email}` : ''}
          </p>
          <div class="mt-2 flex flex-wrap gap-2 empty:hidden">
            {#if team.role === 'OWNER' && member.role !== 'OWNER'}
              <ConfirmButton
                label="Transferir propiedad"
                describe={'Transferir la propiedad a ' + member.fullName}
                disabled={transfer.isPending}
                onconfirm={() => {
                  transfer.mutate(member.id)
                }}
              />
              <Button
                variant="secondary"
                disabled={change.isPending}
                onclick={() => {
                  const role = member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'
                  change.mutate({ id: member.id, role })
                }}
              >
                {member.role === 'ADMIN' ? 'Quitar administrador' : 'Hacer administrador'}
              </Button>
            {/if}
            {#if canRemove(member)}
              <ConfirmButton
                label={isSelf(member) ? 'Salir del equipo' : 'Quitar'}
                describe={isSelf(member) ? 'Salir del equipo' : `Quitar a ${member.fullName}`}
                disabled={remove.isPending}
                onconfirm={() => {
                  remove.mutate(member)
                }}
              />
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {:else}
    <QueryState query={members} />
  {/if}

  {#if team.role !== 'MEMBER'}<AddMemberForm teamId={team.id} />{/if}
  {#if team.role !== 'MEMBER'}
    <Button
      variant="secondary"
      disabled={invitation.isPending}
      onclick={() => {
        invitation.mutate()
      }}
    >
      Crear enlace para un integrante
    </Button>
    {#if invitation.data}<p class="mt-2 break-all">
        Enlace de un uso, válido por siete días: {invitation.data}
      </p>{/if}
  {/if}
  {#if team.role === 'OWNER'}
    <div class="mt-8 border-t border-line pt-4">
      <p class="mb-2">Eliminar el equipo quita el acceso a todos sus integrantes y partidos.</p>
      <ConfirmButton
        label="Eliminar equipo"
        describe="Eliminar equipo"
        disabled={deletion.isPending}
        onconfirm={() => {
          deletion.mutate()
        }}
      />
    </div>
  {/if}
</section>
