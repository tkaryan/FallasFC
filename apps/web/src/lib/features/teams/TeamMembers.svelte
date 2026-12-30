<script lang="ts">
  import MemberList from './MemberList.svelte'
  import { createTeamQuery } from './queries'

  const { teamId }: { teamId: string } = $props()
  const team = createTeamQuery(() => teamId)
</script>

{#if team.data}<MemberList team={team.data} />{/if}
