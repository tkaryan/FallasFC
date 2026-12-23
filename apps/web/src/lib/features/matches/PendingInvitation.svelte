<script lang="ts">
  import { resolve } from '$app/paths'
  import { onMount } from 'svelte'
  import { pendingInvitation } from './pending-invitation'

  let isPending = $state(false)
  onMount(() => {
    isPending = pendingInvitation() !== null
  })
</script>

{#if isPending}
  <p class="mb-4 rounded-lg border border-pitch bg-surface p-3">
    Tienes una invitación pendiente.
    <a class="underline" href={resolve('/invite')}>Verla</a>
  </p>
{/if}
