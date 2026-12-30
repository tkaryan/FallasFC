const DEFAULT_TIME_ZONE = 'America/Lima'

const dateTimeFormat = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: DEFAULT_TIME_ZONE,
})

/** Formats a UTC ISO timestamp in the default time zone. */
export function formatDateTime(isoTimestamp: string): string {
  return dateTimeFormat.format(new Date(isoTimestamp))
}

const dayFormat = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  timeZone: DEFAULT_TIME_ZONE,
})

const timeFormat = new Intl.DateTimeFormat('es-PE', {
  timeStyle: 'short',
  timeZone: DEFAULT_TIME_ZONE,
})

/** Day and month apart, to lay them out separately. */
export function formatDay(isoTimestamp: string) {
  const parts = dayFormat.formatToParts(new Date(isoTimestamp))
  const part = (type: 'day' | 'month') => parts.find((p) => p.type === type)?.value ?? ''
  return { day: part('day'), month: part('month').replace('.', '') }
}

export const formatTime = (isoTimestamp: string) => timeFormat.format(new Date(isoTimestamp))

// Peru has no daylight saving time, so its offset is always the same.
const LIMA_OFFSET_MS = -5 * 60 * 60 * 1000

/** UTC ISO timestamp to the value of a `datetime-local` input, in the default time zone. */
export const toDateTimeInput = (isoTimestamp: string) =>
  new Date(Date.parse(isoTimestamp) + LIMA_OFFSET_MS).toISOString().slice(0, 16)

/** Value of a `datetime-local` input in the default time zone to a UTC ISO timestamp. */
export const fromDateTimeInput = (value: string) => new Date(`${value}:00-05:00`).toISOString()
