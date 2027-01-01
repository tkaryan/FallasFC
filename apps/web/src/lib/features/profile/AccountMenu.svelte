<script lang="ts">
  import { page } from '$app/state'
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Dropdown, PlayerAvatar } from '#lib/components/index.js'
  import { createMutation } from '@tanstack/svelte-query'
  import { signOut } from '../auth/index.js'
  import { forgetPush } from '../notifications/index.js'
  import { createProfileQuery } from './profile-queries'

  const profile = createProfileQuery()
  const leave = createMutation(() => ({
    mutationFn: () => forgetPush().finally(signOut),
  }))
  const itemClass =
    'flex min-h-11 w-full items-center px-4 text-left hover:bg-sage focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pitch disabled:opacity-60'
</script>

<Dropdown
  label="Mi cuenta"
  triggerClass={[
    'flex min-h-11 min-w-11 items-center justify-center gap-2 border-b-4 px-1 pt-1 hover:border-pitch focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-card',
    page.route.id === '/(app)/profile' ? 'border-card' : 'border-transparent',
  ]}
  panelClass="w-56 py-1"
>
  {#snippet trigger()}
    {#if profile.data}
      <PlayerAvatar class="h-9" avatar={profile.data} />
      <span class="max-w-40 truncate max-sm:hidden">
        {profile.data.nickname ?? profile.data.fullName}
      </span>
    {:else}
      <span>Cuenta</span>
    {/if}
    <svg
      class="size-3"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path d="M2 4l4 4 4-4" />
    </svg>
  {/snippet}
  {#snippet children(close: () => void)}
    {#if profile.data}
      <p class="truncate border-b border-line px-4 py-2 text-sm text-muted">
        {profile.data.fullName}
      </p>
    {/if}
    <a class={itemClass} href={resolve('/(app)/profile')} onclick={close}>Perfil</a>
    <button
      type="button"
      class={itemClass}
      disabled={leave.isPending}
      onclick={() => {
        leave.mutate()
      }}
    >
      {leave.isPending ? 'Cerrando sesión…' : 'Cerrar sesión'}
    </button>
    {#if leave.error}
      <div class="p-2"><Alert tone="danger">{apiErrorMessage(leave.error)}</Alert></div>
    {/if}
  {/snippet}
</Dropdown>
