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
