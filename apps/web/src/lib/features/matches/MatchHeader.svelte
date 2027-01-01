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
  <header class="turf flex flex-wrap items-baseline gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
    <h1
      class="min-w-0 text-3xl leading-none font-extrabold wrap-anywhere uppercase italic sm:text-4xl"
    >
      {data.name}
    </h1>
    <p>
      <time datetime={data.startsAt}>{formatDateTime(data.startsAt)}</time>
      · {MATCH_STATUS_LABELS[data.status]}
    </p>
    {#if data.viewer.isMember}
      <a
        class="underline underline-offset-4"
        href={resolve('/(app)/teams/[teamId]', { teamId: data.teamId })}
      >
        {data.teamName}
      </a>
    {/if}
  </header>
{/if}
