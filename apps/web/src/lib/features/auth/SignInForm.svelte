<script lang="ts">
  import { resolve } from '$app/paths'
  import { Form, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import { authErrorMessage } from './auth-errors'
  import { signIn } from './auth-service'
  import { signInSchema } from './schemas'

  const form = createForm({
    initial: { email: '', password: '' },
    schema: signInSchema,
    onSubmit: signIn,
    errorMessage: authErrorMessage,
  })
</script>

<Form {form} submitLabel="Ingresar" submittingLabel="Ingresando…">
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
    autocomplete="current-password"
    bind:value={form.values.password}
    error={form.errors.password}
  />
</Form>

<p class="mt-4">
  <a class="underline" href={resolve('/(auth)/forgot-password')}>Olvidé mi contraseña</a>
</p>
<p class="mt-2">
  ¿No tienes cuenta? <a class="underline" href={resolve('/(auth)/sign-up')}>Regístrate</a>
</p>
