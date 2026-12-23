import { fullNameSchema, type Profile, type UpdateProfile } from '@fallas-fc/contracts'
import type { AuthIdentity } from '../../auth'
import type { ProfileRepository } from '../repositories/profile.repository'

const DEFAULT_NAME = 'Jugador'

export interface ProfileService {
  /** Returns the profile, creating it the first time an account is used. */
  get(identity: AuthIdentity): Promise<Profile>
  update(identity: AuthIdentity, changes: UpdateProfile): Promise<Profile>
}

export function createProfileService(repository: ProfileRepository): ProfileService {
  async function get(identity: AuthIdentity) {
    const current = await repository.findByUserId(identity.userId)
    // Supabase Auth owns the email: keep the local copy in step with it.
    if (current?.email === identity.email) return current

    await repository.save({
      userId: identity.userId,
      email: identity.email,
      fullName: initialName(identity),
    })
    const saved = await repository.findByUserId(identity.userId)
    if (!saved) throw new Error('The profile could not be created')
    return saved
  }

  return {
    get,
    async update(identity, changes) {
      const profile = await get(identity)
      if (Object.keys(changes).length === 0) return profile

      await repository.update(identity.userId, changes)
      return { ...profile, ...changes }
    },
  }
}

function initialName({ suggestedName }: AuthIdentity): string {
  const name = fullNameSchema.safeParse(suggestedName)
  return name.success ? name.data : DEFAULT_NAME
}
