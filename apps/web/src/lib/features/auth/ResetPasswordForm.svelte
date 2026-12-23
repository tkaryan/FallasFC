<script lang="ts">
  import { goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { Alert, Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { authErrorMessage } from './auth-errors'
  import { changePassword } from './auth-service'
  import { MIN_PASSWORD_LENGTH, resetPasswordSchema } from './schemas'
  import { session } from './session.svelte'

  const form = createForm({
    initial: { password: '', confirmation: '' },
    schema: resetPasswordSchema,
    onSubmit: async ({ password }) => {
      await changePassword(password)
      await goto(resolve('/'))
    },
    errorMessage: authErrorMessage,
  })
</script>

<!-- The link in the email opens a session, which allows changing the password. -->
{#if session.status === 'loading'}
  <p class="text-muted" role="status">Comprobando el enlace…</p>
{:else if session.status === 'anonymous'}
  <Alert tone="danger">El enlace no es válido o ya venció.</Alert>
  <p class="mt-4">
    <a class="underline" href={resolve('/(auth)/forgot-password')}>Pedir otro enlace</a>
  </p>
{:else}
  <Form {form} submitLabel="Guardar contraseña" submittingLabel="Guardando…">
    <TextField
      label="Nueva contraseña"
      type="password"
      name="password"
      autocomplete="new-password"
      hint="Al menos {MIN_PASSWORD_LENGTH} caracteres."
      bind:value={form.values.password}
      error={form.errors.password}
    />
    <TextField
      label="Repite la contraseña"
      type="password"
      name="confirmation"
      autocomplete="new-password"
      bind:value={form.values.confirmation}
      error={form.errors.confirmation}
    />
  </Form>
{/if}
