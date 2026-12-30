<script lang="ts">
  import { resolve } from '$app/paths'
  import { buttonClass, PlayerAvatar } from '#lib/components/index.js'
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
  <div class="grid items-start gap-x-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    <MyMatches />
    <MyTeams />
  </div>
{:else}
  <div class="turf grid items-end gap-6 px-6 pt-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-12">
    <div class="sm:self-center sm:pb-8">
      <h1
        class="max-w-[18ch] font-poster text-4xl leading-tight font-extrabold uppercase italic sm:text-6xl"
      >
        Tu pichanga, organizada
      </h1>
      <p class="mt-4 text-sage">Organiza partidos, invitados y pagos de tu equipo.</p>
    </div>
    <PlayerAvatar
      avatar={{
        skinTone: 2,
        hairStyle: 1,
        hairColor: 0,
        jerseyNumber: 10,
        preferredPosition: null,
      }}
      animated
      class="mx-auto h-56 sm:h-80"
    />
  </div>
  {#if session.status === 'anonymous'}
    <a class={['mt-6', buttonClass()]} href={resolve('/(auth)/sign-up')}> Crear cuenta </a>
    <p class="mt-4">
      ¿Ya tienes cuenta? <a class="underline" href={resolve('/(auth)/sign-in')}>Ingresa</a>
    </p>
  {/if}
{/if}
