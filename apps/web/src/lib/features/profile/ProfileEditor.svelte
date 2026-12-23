<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button } from '#lib/components/index.js'
  import { createProfileQuery } from './profile-queries'
  import ProfileForm from './ProfileForm.svelte'

  const profile = createProfileQuery()
</script>

{#if profile.data}
  <ProfileForm profile={profile.data} />
{:else if profile.isError}
  <Alert tone="danger">{apiErrorMessage(profile.error)}</Alert>
  <Button class="mt-4 w-full" disabled={profile.isFetching} onclick={() => void profile.refetch()}>
    Reintentar
  </Button>
{:else}
  <p class="text-muted" role="status">Cargando tu perfil…</p>
{/if}
