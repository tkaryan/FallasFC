import type { TeamRole } from '@fallas-fc/contracts'

const RANK: Record<TeamRole, number> = { MEMBER: 0, ADMIN: 1, OWNER: 2 }

/** Each role includes the permissions of the ones below it. */
export const hasRole = (current: TeamRole, required: TeamRole) => RANK[current] >= RANK[required]
