<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { page } from '$app/state'
  import { Alert, Button, SectionMenu } from '#lib/components/index.js'
  import { currentSection } from '#lib/utils/section.js'
  import AvatarForm from './AvatarForm.svelte'
  import InfoForm from './InfoForm.svelte'
  import { createProfileQuery } from './profile-queries'

  const SECTIONS = { avatar: 'Avatar', informacion: 'Información' }
  const profile = createProfileQuery()
  const section = $derived(currentSection(page.url, SECTIONS))
</script>

{#if profile.data}
  <SectionMenu label="Secciones del perfil" sections={SECTIONS} />
  <!-- Both stay rendered, so changing tabs does not lose what was not saved. -->
  <div class="mt-4" hidden={section !== 'avatar'}><AvatarForm profile={profile.data} /></div>
  <div class="mt-4" hidden={section !== 'informacion'}><InfoForm profile={profile.data} /></div>
{:else if profile.isError}
  <Alert tone="danger">{apiErrorMessage(profile.error)}</Alert>
  <Button class="mt-4 w-full" disabled={profile.isFetching} onclick={() => void profile.refetch()}>
    Reintentar
  </Button>
{:else}
  <p class="text-muted" role="status">Cargando tu perfil…</p>
{/if}
