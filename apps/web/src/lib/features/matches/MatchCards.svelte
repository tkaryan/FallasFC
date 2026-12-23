<script lang="ts">
  import { resolve } from '$app/paths'
  import { formatDateTime } from '#lib/utils/date.js'
  import type { MatchSummary } from '@fallas-fc/contracts'
  import { MATCH_STATUS_LABELS, money } from './labels'

  const { matches }: { matches: MatchSummary[] } = $props()
</script>

<ul class="space-y-2">
  {#each matches as match (match.id)}
    <li>
      <a
        class="block rounded-lg border border-line bg-surface p-3"
        href={resolve('/(app)/matches/[matchId]', { matchId: match.id })}
      >
        <span class="flex justify-between gap-3">
          <span class="font-medium">{match.name}</span>
          <span class="text-sm text-muted">{MATCH_STATUS_LABELS[match.status]}</span>
        </span>
        <span class="block text-sm text-muted">
          {formatDateTime(match.startsAt)} · {match.venueName}
        </span>
        <span class="block text-sm text-muted">
          {match.confirmedCount}/{match.maxParticipants} · {money(match.pricePerPerson)} · {match.teamName}
        </span>
      </a>
    </li>
  {/each}
</ul>
