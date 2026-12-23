import { onMount } from 'svelte'
import type { z } from 'zod'

interface FormOptions<Values extends Record<string, string | boolean>, Output> {
  initial: Values
  schema: z.ZodType<Output>
  onSubmit: (data: Output) => Promise<void>
  errorMessage: (error: unknown) => string
}

export interface FormState {
  submit: (event: SubmitEvent) => Promise<void>
  readonly formError: string | null
  readonly isSubmitting: boolean
  readonly canSubmit: boolean
}

/** State shared by every form: values, one error per field, and the submission. */
export function createForm<Values extends Record<string, string | boolean>, Output>({
  initial,
  schema,
  onSubmit,
  errorMessage,
}: FormOptions<Values, Output>) {
  const values = $state({ ...initial })
  let errors = $state.raw<Partial<Record<string, string>>>({})
  let formError = $state<string | null>(null)
  let isSubmitting = $state(false)
  let isInteractive = $state(false)

  onMount(() => {
    isInteractive = true
  })

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (isSubmitting) return

    formError = null
    const result = schema.safeParse($state.snapshot(values))
    errors = result.success ? {} : firstErrorByField(result.error)
    if (!result.success) return

    isSubmitting = true
    try {
      await onSubmit(result.data)
    } catch (error) {
      formError = errorMessage(error)
    } finally {
      isSubmitting = false
    }
  }

  return {
    values,
    submit,
    reset() {
      Object.assign(values, initial)
    },
    get errors() {
      return errors
    },
    get formError() {
      return formError
    },
    get isSubmitting() {
      return isSubmitting
    },
    get canSubmit() {
      return isInteractive && !isSubmitting
    },
  }
}

function firstErrorByField(error: z.ZodError): Partial<Record<string, string>> {
  const errors: Partial<Record<string, string>> = {}
  for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message
  return errors
}
