import type { Profile, UpdateProfile } from '@fallas-fc/contracts'
import { schema, type Database } from '@fallas-fc/database'
import { eq } from 'drizzle-orm'

const { players, users } = schema

export interface NewProfile {
  userId: string
  email: string
  fullName: string
}

export interface ProfileRepository {
  findByUserId(userId: string): Promise<Profile | null>
  /** Creates the account and its player, or refreshes the email. Safe to call concurrently. */
  save(profile: NewProfile): Promise<void>
  update(userId: string, changes: UpdateProfile): Promise<void>
}

export function createProfileRepository(database: Database): ProfileRepository {
  return {
    async findByUserId(userId) {
      const [profile] = await database
        .select({
          playerId: players.id,
          email: users.email,
          fullName: players.fullName,
          nickname: players.nickname,
          phone: players.phone,
          preferredPosition: players.preferredPosition,
          skinTone: players.skinTone,
          hairStyle: players.hairStyle,
          hairColor: players.hairColor,
          jerseyNumber: players.jerseyNumber,
        })
        .from(users)
        .innerJoin(players, eq(players.userId, users.id))
        .where(eq(users.id, userId))
      return profile ?? null
    },

    async save({ userId, email, fullName }) {
      await database.transaction(async (tx) => {
        await tx
          .insert(users)
          .values({ id: userId, email })
          .onConflictDoUpdate({ target: users.id, set: { email, updatedAt: new Date() } })
        await tx
          .insert(players)
          .values({ userId, fullName })
          .onConflictDoNothing({ target: players.userId })
      })
    },

    async update(userId, changes) {
      await database.update(players).set(changes).where(eq(players.userId, userId))
    },
  }
}
