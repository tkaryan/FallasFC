<script lang="ts">
  import { Button } from '#lib/components/index.js'
  import { signOut } from '#lib/features/auth/index.js'
  import { forgetPush } from '#lib/features/notifications/index.js'
  import { ProfileEditor } from '#lib/features/profile/index.js'
</script>

<svelte:head><title>Mi perfil · Fallas FC</title></svelte:head>

<h1 class="mb-6 text-2xl font-bold">Mi perfil</h1>
<ProfileEditor />
<Button variant="secondary" class="mt-8 w-full" onclick={() => void forgetPush().finally(signOut)}>
  Cerrar sesión
</Button>
