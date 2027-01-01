<script lang="ts">
  import { resolve } from '$app/paths'
  import { formatDay, formatTime } from '#lib/utils/date.js'
  import type { MatchSummary } from '@fallas-fc/contracts'
  import { MATCH_STATUS_LABELS, money } from './labels'

  /** `wide` when the list has the whole page. */
  const { matches, wide = false }: { matches: MatchSummary[]; wide?: boolean } = $props()
</script>

<ul class={['grid gap-2', wide && 'lg:grid-cols-2']}>
  {#each matches as match (match.id)}
    {@const { day, month } = formatDay(match.startsAt)}
    <li>
      <a
        class="flex overflow-hidden rounded-lg border border-line bg-surface hover:border-pitch focus-visible:outline-2 focus-visible:outline-pitch"
        href={resolve('/(app)/matches/[matchId]', { matchId: match.id })}
      >
        <time
          class="flex w-16 shrink-0 flex-col items-center justify-center bg-pitch font-poster leading-none text-white"
          datetime={match.startsAt}
        >
          <span class="text-3xl font-extrabold">{day}</span>
          <span class="mt-1">{month}</span>
        </time>
        <span class="min-w-0 flex-1 p-3">
          <span class="block font-poster text-xl leading-tight font-bold break-words">
            {match.name}
          </span>
          <span class="block text-sm text-muted">
            {formatTime(match.startsAt)} · {match.venueName} · {match.teamName}
          </span>
          <span class="block text-sm">
            {MATCH_STATUS_LABELS[match.status]} · {match.confirmedCount}/{match.maxParticipants}
            · {money(match.pricePerPerson)}
          </span>
        </span>
      </a>
    </li>
  {/each}
</ul>
