<script lang="ts">
  import { resolve } from '$app/paths'
  import { session } from '#lib/features/auth/index.js'
  import { MyMatches, PendingInvitation } from '#lib/features/matches/index.js'
  import { ProfileGreeting } from '#lib/features/profile/index.js'
  import { MyTeams } from '#lib/features/teams/index.js'
</script>

<svelte:head>
  <title>Fallas FC</title>
  <meta name="description" content="Organiza partidos, invitados y pagos de tu equipo." />
</svelte:head>

{#if session.status === 'authenticated'}
  <PendingInvitation />
  <ProfileGreeting />
  <MyMatches />
  <MyTeams />
{:else}
  <h1 class="text-3xl font-bold">Tu pichanga, organizada</h1>
  <p class="mt-2 text-muted">Organiza partidos, invitados y pagos de tu equipo.</p>
  {#if session.status === 'anonymous'}
    <a
      class="mt-6 flex min-h-11 items-center justify-center rounded-lg bg-pitch px-4 font-medium text-white"
      href={resolve('/(auth)/sign-up')}
    >
      Crear cuenta
    </a>
    <p class="mt-4">
      ¿Ya tienes cuenta? <a class="underline" href={resolve('/(auth)/sign-in')}>Ingresa</a>
    </p>
  {/if}
{/if}
