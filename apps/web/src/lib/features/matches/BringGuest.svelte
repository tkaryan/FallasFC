<script lang="ts">
  import { Button, Modal } from '#lib/components/index.js'
  import type { Match } from '@fallas-fc/contracts'
  import GuestForm from './GuestForm.svelte'
  import SignUpForm from './SignUpForm.svelte'

  const { match }: { match: Match } = $props()
  const room = $derived(match.guestLimit - match.viewer.guestsUsed)
  let isOpen = $state(false)
</script>

{#if room > 0}
  <Button
    size="sm"
    onclick={() => {
      isOpen = true
    }}
  >
    + Invitado
  </Button>
{/if}

{#if isOpen}
  <Modal
    title="Llevar un invitado"
    onclose={() => {
      isOpen = false
    }}
  >
    {#snippet children(close: () => void)}
      {#if match.receiptMethods.length > 0}
        <SignUpForm
          target={{ matchId: match.id }}
          {match}
          self={false}
          maxGuests={Math.min(room, match.maxParticipants - match.confirmedCount)}
          onsuccess={close}
        />
      {:else}
        <GuestForm matchId={match.id} onsuccess={close} />
      {/if}
    {/snippet}
  </Modal>
{/if}
