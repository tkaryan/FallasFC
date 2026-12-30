/** Shared with links that look like buttons. The thick edge sinks when pressed. */
export const buttonClass = (variant: 'primary' | 'secondary' = 'primary') => [
  'inline-flex min-h-11 items-center justify-center rounded-lg border-b-4 px-4 pt-1 font-semibold active:translate-y-0.5 active:border-b-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:opacity-60',
  variant === 'primary'
    ? 'border-pitch-deep bg-pitch text-white'
    : 'border border-line bg-surface text-ink',
]
