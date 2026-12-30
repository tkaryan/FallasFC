<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button } from '#lib/components/index.js'
  import { createProfileQuery } from './profile-queries'

  const profile = createProfileQuery()
</script>

{#if profile.data}
  <h1 class="text-4xl font-extrabold uppercase italic">
    Hola, {profile.data.nickname ?? profile.data.fullName}
  </h1>
{:else if profile.isError}
  <Alert tone="danger">{apiErrorMessage(profile.error)}</Alert>
  <Button class="mt-4 w-full" disabled={profile.isFetching} onclick={() => void profile.refetch()}>
    Reintentar
  </Button>
{:else}
  <p class="text-muted" role="status">Cargando…</p>
{/if}
