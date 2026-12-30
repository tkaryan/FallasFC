<script lang="ts">
  import GuestForm from './GuestForm.svelte'
  import InviteLink from './InviteLink.svelte'
  import { takesPlayers } from './labels'
  import ParticipantList from './ParticipantList.svelte'
  import { createMatchQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const match = createMatchQuery(() => matchId)
</script>

<ParticipantList {matchId} />
{#if match.data && takesPlayers(match.data) && match.data.viewer.isMember}
  {#if match.data.viewer.guestsUsed < match.data.guestLimit}
    <GuestForm {matchId} />
  {/if}
  <InviteLink match={match.data} />
{/if}
