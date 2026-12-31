import { isHomeSpot, type LineupPlayer, type PlayerPosition, type Spot } from '@fallas-fc/contracts'

/** Players per line, from the defense to the attack, besides the goalkeeper. */
const LINES: Record<number, number[]> = {
  2: [1],
  3: [1, 1],
  4: [2, 1],
  5: [1, 2, 1],
  6: [2, 2, 1],
  7: [2, 3, 1],
  8: [3, 3, 1],
  9: [3, 3, 2],
  10: [3, 4, 2],
  11: [4, 3, 3],
}

const mirror = ({ x, y }: Spot): Spot => ({ x: 100 - x, y: 100 - y })

/** Usual places for a side with that many players, goalkeeper first. */
export function formation(size: number, isHome: boolean): Spot[] {
  const lines = LINES[size] ?? []
  const home = [
    { x: 50, y: 94 },
    ...lines.flatMap((count, line) =>
      Array.from({ length: count }, (_, index) => ({
        x: Math.round(((index + 1) / (count + 1)) * 100),
        y: lines.length === 1 ? 70 : Math.round(81 - (line * 24) / (lines.length - 1)),
      })),
    ),
  ].slice(0, size)
  return isHome ? home : home.map(mirror)
}

const DEPTH: Record<PlayerPosition, number> = {
  GOALKEEPER: 0,
  DEFENDER: 1,
  MIDFIELDER: 2,
  FORWARD: 3,
}
const depthOf = ({ avatar }: LineupPlayer) => DEPTH[avatar.preferredPosition ?? 'MIDFIELDER']

/** Two sides at random, everyone as close as possible to where they like to play. */
export function drawTeams(
  players: LineupPlayer[],
  pitchSize: number,
  random: () => number = Math.random,
): LineupPlayer[] {
  const chosen = players
    .map((player) => ({ player, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ player }) => player)
    // Goalkeepers are few: they never start on the bench.
    .sort((a, b) => Number(depthOf(a) !== 0) - Number(depthOf(b) !== 0))
    .slice(0, pitchSize * 2)
    .sort((a, b) => depthOf(a) - depthOf(b))

  const spots = new Map<string, Spot>()
  for (const isHome of [true, false]) {
    // 0, 3, 4, 7… against 1, 2, 5, 6…, so that no side gets the best of every line.
    const side = chosen.filter((_, index) => [0, 3].includes(index % 4) === isHome)
    const places = formation(side.length, isHome)
    side.forEach((player, index) => {
      const spot = places[index]
      if (spot) spots.set(player.participantId, spot)
    })
  }
  return players.map((player) => ({ ...player, spot: spots.get(player.participantId) ?? null }))
}

const clamp = (value: number, margin: number) =>
  Math.round(Math.min(100 - margin, Math.max(margin, value)))

export const countSide = (players: LineupPlayer[], isHome: boolean) =>
  players.filter(({ spot }) => spot && isHomeSpot(spot) === isHome).length

/**
 * Moves a player, or sends them to the bench with `null`. Dropped on top of someone, they swap
 * places. Returns `null` when that side is already complete.
 */
export function movePlayer(
  players: LineupPlayer[],
  participantId: string,
  target: Spot | null,
  pitchSize: number,
): LineupPlayer[] | null {
  const moving = players.find((player) => player.participantId === participantId)
  if (!moving) return null
  const spot = target && { x: clamp(target.x, 7), y: clamp(target.y, 5) }
  const under =
    spot &&
    players.find(
      (player) =>
        player !== moving &&
        player.spot &&
        Math.abs(player.spot.x - spot.x) < 8 &&
        Math.abs(player.spot.y - spot.y) < 5,
    )
  const next = players.map((player) => {
    if (player === moving) return { ...player, spot: under ? under.spot : spot }
    return player === under ? { ...player, spot: moving.spot } : player
  })
  const fits = [true, false].every((isHome) => countSide(next, isHome) <= pitchSize)
  return fits ? next : null
}

/** On a smaller pitch, whoever no longer fits goes to the bench. */
export function fitToPitch(players: LineupPlayer[], pitchSize: number): LineupPlayer[] {
  const taken = { home: 0, away: 0 }
  return players.map((player) => {
    if (!player.spot) return player
    const side = isHomeSpot(player.spot) ? 'home' : 'away'
    taken[side] += 1
    return taken[side] > pitchSize ? { ...player, spot: null } : player
  })
}
