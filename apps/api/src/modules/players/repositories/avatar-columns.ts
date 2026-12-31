import { schema } from '@fallas-fc/database'

const { players } = schema

/** What the web app needs to draw a player. */
export const avatarColumns = {
  skinTone: players.skinTone,
  hairStyle: players.hairStyle,
  hairColor: players.hairColor,
  jerseyNumber: players.jerseyNumber,
  preferredPosition: players.preferredPosition,
}
