import type { Avatar } from '@fallas-fc/contracts'

/** Pixel art as text: one character per pixel, `.` is transparent. */
export interface Run {
  x: number
  y: number
  width: number
  color: string
}

export const SKIN_TONES = ['#f6d3b3', '#e0a97e', '#c08457', '#8d5a3a', '#5a3825']
export const HAIR_COLORS = ['#1d1a18', '#5b3a22', '#a8692f', '#e0b84c', '#b9b9b4']
export const HAIR_STYLES = ['Corto', 'Rulos', 'Largo', 'Rapado', 'Cresta']

const TOP = [
  '................',
  '................',
  '.....kkkkkk.....',
  '....kssssssk....',
  '....kssssssk....',
  '....kskssksk....',
  '....kssssssk....',
  '....ksskkssk....',
  '.....kssssk.....',
  '...kkkjssjkkk...',
  '..kjjjjjjjjjjk..',
  '..kjjjjjjjjjjk..',
  '..kjkjjjjjjkjk..',
  '..kskjjjjjjksk..',
  '..kskjjjjjjksk..',
  '..kkkjjjjjjkkk..',
  '....kwwwwwwk....',
]
const STANDING = [
  '....kwwwwwwk....',
  '....kwwkkwwk....',
  '....ksskkssk....',
  '....kjjkkjjk....',
  '...kbbbkkbbbk...',
  '...kkkkkkkkkk...',
]
const KICKING = [
  '....kwwwwwwk....',
  '....kwwkwwwwk...',
  '....ksskksssjk..',
  '....kjjk.kkjbbk.',
  '...kbbbk...kbbk.',
  '...kkkkk....kk..',
]
/** Drawn over the head, one per entry of `HAIR_STYLES`. */
const HAIR = [
  ['', '', '.....hhhhhh.....', '....hhhhhhhh....', '....hh....hh....'],
  [
    '',
    '....hhhhhhhh....',
    '...hhhhhhhhhh...',
    '...hhhhhhhhhh...',
    '...hhh....hhh...',
    '...hh......hh...',
  ],
  [
    '',
    '',
    '.....hhhhhh.....',
    '....hhhhhhhh....',
    '...hhh....hhh...',
    '...hh......hh...',
    '...hh......hh...',
    '...hh......hh...',
    '...hh......hh...',
  ],
  ['', '', '.....hhhhhh.....', '....h......h....'],
  ['.......hh.......', '.......hh.......', '.....khhhhk.....', '.......hh.......'],
]
const BALL = ['.kkk.', 'kwwwk', 'kwkwk', 'kwwwk', '.kkk.']
const DIGITS = [
  '111101101101111',
  '010110010010111',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001001001',
  '111101111101111',
  '111101111001111',
]

export function toRuns(rows: string[], palette: Record<string, string>, top = 0): Run[] {
  return rows.flatMap((row, y) =>
    [...row.matchAll(/(.)\1*/g)].flatMap(({ 0: run, 1: pixel = '.', index }) => {
      const color = palette[pixel]
      return color ? [{ x: index, y: y + top, width: run.length, color }] : []
    }),
  )
}

const numberRuns = (number: number, color: string) =>
  Array.from(String(number)).flatMap((digit, position) =>
    toRuns(
      (DIGITS[Number(digit)]?.match(/.{3}/g) ?? []).map((row) => ' '.repeat(position * 4) + row),
      { '1': color },
    ),
  )

export function drawPlayer(avatar: Avatar) {
  const isKeeper = avatar.preferredPosition === 'GOALKEEPER'
  const palette = {
    k: '#14241b',
    s: SKIN_TONES[avatar.skinTone] ?? '#e0a97e',
    h: HAIR_COLORS[avatar.hairColor] ?? '#1d1a18',
    j: isKeeper ? '#f2c230' : '#ffffff',
    w: isKeeper ? '#33443a' : '#3b8a58',
    b: '#d9542b',
  }
  return {
    body: [...toRuns(TOP, palette), ...toRuns(HAIR[avatar.hairStyle] ?? [], palette)],
    standing: toRuns(STANDING, palette, TOP.length),
    kicking: toRuns(KICKING, palette, TOP.length),
    ball: toRuns(BALL, { k: '#14241b', w: '#ffffff' }),
    number: avatar.jerseyNumber === null ? [] : numberRuns(avatar.jerseyNumber, '#1f4a31'),
    numberWidth: String(avatar.jerseyNumber ?? '').length * 4 - 1,
  }
}
