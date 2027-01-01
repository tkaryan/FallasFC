export type ButtonVariant = 'primary' | 'secondary'
export type ButtonSize = 'md' | 'sm'

const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-11 border-b-4 px-4 pt-1 active:border-b-2',
  // For rows and toolbars. Fingers still get the full height.
  sm: 'min-h-9 border-b-2 px-3 text-sm pointer-coarse:min-h-11',
}

/** Shared with links that look like buttons. The thick edge sinks when pressed. */
export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md') => [
  'inline-flex items-center justify-center rounded-lg font-semibold active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch disabled:opacity-60',
  SIZES[size],
  variant === 'primary'
    ? 'border-pitch-deep bg-pitch text-white'
    : 'border border-line bg-surface text-ink',
]
