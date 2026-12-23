<script lang="ts">
  import { resolve } from '$app/paths'
  import { Alert, Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { authErrorMessage } from './auth-errors'
  import { signUp } from './auth-service'
  import { MIN_PASSWORD_LENGTH, signUpSchema } from './schemas'

  let needsConfirmation = $state(false)

  const form = createForm({
    initial: { fullName: '', email: '', password: '' },
    schema: signUpSchema,
    onSubmit: async (account) => {
      ;({ needsConfirmation } = await signUp(account))
    },
    errorMessage: authErrorMessage,
  })
</script>

{#if needsConfirmation}
  <Alert tone="success">
    Te enviamos un correo a {form.values.email}. Abre el enlace para activar tu cuenta.
  </Alert>
{:else}
  <Form {form} submitLabel="Crear cuenta" submittingLabel="Creando cuenta…">
    <TextField
      label="Nombre y apellido"
      name="fullName"
      autocomplete="name"
      bind:value={form.values.fullName}
      error={form.errors.fullName}
    />
    <TextField
      label="Correo"
      type="email"
      name="email"
      autocomplete="email"
      bind:value={form.values.email}
      error={form.errors.email}
    />
    <TextField
      label="Contraseña"
      type="password"
      name="password"
      autocomplete="new-password"
      hint="Al menos {MIN_PASSWORD_LENGTH} caracteres."
      bind:value={form.values.password}
      error={form.errors.password}
    />
  </Form>
{/if}

<p class="mt-4">
  ¿Ya tienes cuenta? <a class="underline" href={resolve('/(auth)/sign-in')}>Ingresa</a>
</p>
