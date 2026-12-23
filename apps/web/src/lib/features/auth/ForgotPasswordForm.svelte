<script lang="ts">
  import { resolve } from '$app/paths'
  import { Alert, Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { authErrorMessage } from './auth-errors'
  import { requestPasswordReset } from './auth-service'
  import { forgotPasswordSchema } from './schemas'

  let isSent = $state(false)

  const form = createForm({
    initial: { email: '' },
    schema: forgotPasswordSchema,
    onSubmit: async ({ email }) => {
      await requestPasswordReset(email)
      isSent = true
    },
    errorMessage: authErrorMessage,
  })
</script>

{#if isSent}
  <!-- Never reveals whether the account exists. -->
  <Alert tone="success">
    Si existe una cuenta con ese correo, recibirás un enlace para crear una nueva contraseña.
  </Alert>
{:else}
  <Form {form} submitLabel="Enviar enlace" submittingLabel="Enviando…">
    <TextField
      label="Correo"
      type="email"
      name="email"
      autocomplete="email"
      hint="Te enviaremos un enlace para crear una nueva contraseña."
      bind:value={form.values.email}
      error={form.errors.email}
    />
  </Form>
{/if}

<p class="mt-4"><a class="underline" href={resolve('/(auth)/sign-in')}>Volver a ingresar</a></p>
