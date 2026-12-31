<script lang="ts">
  import GuestForm from './GuestForm.svelte'
  import MatchLineup from './MatchLineup.svelte'
  import InviteLink from './InviteLink.svelte'
  import { takesPlayers } from './labels'
  import ParticipantList from './ParticipantList.svelte'
  import { createMatchQuery } from './queries'
  import SignUpForm from './SignUpForm.svelte'

  const { matchId }: { matchId: string } = $props()
  const match = createMatchQuery(() => matchId)
  const guestRoom = $derived(match.data ? match.data.guestLimit - match.data.viewer.guestsUsed : 0)
</script>

{#if match.data && match.data.status !== 'DRAFT'}<MatchLineup {matchId} />{/if}
<ParticipantList {matchId} />
{#if match.data && takesPlayers(match.data) && match.data.viewer.isMember}
  {#if guestRoom > 0}
    <h3 class="mt-6 mb-2 font-semibold">Llevar un invitado</h3>
    {#if match.data.receiptMethods.length > 0}
      <SignUpForm
        target={{ matchId }}
        match={match.data}
        self={false}
        maxGuests={Math.min(guestRoom, match.data.maxParticipants - match.data.confirmedCount)}
      />
    {:else}
      <GuestForm {matchId} />
    {/if}
  {/if}
  <InviteLink match={match.data} />
{/if}
