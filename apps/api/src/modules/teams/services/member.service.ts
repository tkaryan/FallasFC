import type { TeamMember, TeamRole } from '@fallas-fc/contracts'
import { ApiException } from '../../../shared/api-exception'
import type { MemberRepository } from '../repositories/member.repository'
import { hasRole } from './team-role'

export interface Actor {
  playerId: string
  role: TeamRole
}

export interface MemberService {
  list(teamId: string, actor: Actor): Promise<TeamMember[]>
  add(teamId: string, email: string): Promise<TeamMember>
  setRole(teamId: string, memberId: string, role: 'ADMIN' | 'MEMBER'): Promise<TeamMember>
  remove(teamId: string, memberId: string, actor: Actor): Promise<void>
}

const forbidden = (message: string) => new ApiException(403, 'FORBIDDEN', message)
const changed = () =>
  new ApiException(409, 'MEMBER_CHANGED', 'El integrante cambió. Vuelve a cargar la lista.')

export function createMemberService(repository: MemberRepository): MemberService {
  async function get(teamId: string, memberId: string) {
    const member = await repository.find(teamId, memberId)
    if (!member) {
      throw new ApiException(404, 'MEMBER_NOT_FOUND', 'No encontramos a este integrante.')
    }
    return member
  }

  return {
    async list(teamId, actor) {
      const members = await repository.list(teamId)
      if (hasRole(actor.role, 'ADMIN')) return members
      return members.map((member) => ({ ...member, email: null }))
    },

    async add(teamId, email) {
      const playerId = await repository.findPlayerIdByEmail(email)
      if (!playerId) {
        throw new ApiException(
          404,
          'ACCOUNT_NOT_FOUND',
          'No hay una cuenta con ese correo. Pídele que se registre e ingrese una vez.',
        )
      }
      const memberId = await repository.add(teamId, playerId)
      if (!memberId) {
        throw new ApiException(409, 'ALREADY_MEMBER', 'Esa persona ya está en el equipo.')
      }
      return get(teamId, memberId)
    },

    async setRole(teamId, memberId, role) {
      const member = await get(teamId, memberId)
      if (member.role === 'OWNER') throw forbidden('El rol del propietario no se puede cambiar.')
      if (!(await repository.setRole(teamId, member, role))) throw changed()
      return { ...member, role }
    },

    async remove(teamId, memberId, actor) {
      const member = await get(teamId, memberId)
      if (member.role === 'OWNER') throw forbidden('El propietario no puede salir del equipo.')

      // Anyone may leave; removing someone else requires a higher role.
      const isSelf = member.playerId === actor.playerId
      if (!isSelf && hasRole(member.role, actor.role)) {
        throw forbidden('No tienes permiso para quitar a este integrante.')
      }
      if (!(await repository.remove(teamId, member, member.role))) throw changed()
    },
  }
}
