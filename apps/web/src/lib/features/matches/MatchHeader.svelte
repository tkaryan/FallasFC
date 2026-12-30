<script lang="ts">
  import { resolve } from '$app/paths'
  import { formatDateTime } from '#lib/utils/date.js'
  import { MATCH_STATUS_LABELS } from './labels'
  import { createMatchQuery } from './queries'

  const { matchId }: { matchId: string } = $props()
  const match = createMatchQuery(() => matchId)
  const data = $derived(match.data)
</script>

{#if data}
  <header class="turf p-5 sm:p-8">
    <h1 class="text-4xl leading-none font-extrabold break-words uppercase italic sm:text-6xl">
      {data.name}
    </h1>
    <p class="mt-3 text-lg">
      <time datetime={data.startsAt}>{formatDateTime(data.startsAt)}</time>
      · {MATCH_STATUS_LABELS[data.status]}
    </p>
    {#if data.viewer.isMember}
      <a
        class="mt-1 inline-block underline underline-offset-4"
        href={resolve('/(app)/teams/[teamId]', { teamId: data.teamId })}
      >
        {data.teamName}
      </a>
    {/if}
  </header>
{/if}
