<script lang="ts">
  import { ViewSwitch } from '#lib/components/index.js'
  import MatchLineup from './MatchLineup.svelte'
  import ParticipantList from './ParticipantList.svelte'
  import { createMatchQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const match = createMatchQuery(() => matchId)
  let view = $state<'pitch' | 'players'>('pitch')
</script>

<div class="mt-4">
  {#if match.data && match.data.status !== 'DRAFT'}
    <ViewSwitch
      label="Qué ver del plantel"
      views={[
        { id: 'pitch', label: 'Cancha' },
        { id: 'players', label: `Jugadores (${String(match.data.confirmedCount)})` },
      ]}
      bind:value={view}
    />
    <MatchLineup {matchId} {view}><ParticipantList {matchId} /></MatchLineup>
  {:else}
    <ParticipantList {matchId} />
  {/if}
</div>
