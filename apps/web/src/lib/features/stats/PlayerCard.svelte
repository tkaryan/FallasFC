<script lang="ts">
  import { resolve } from '$app/paths'
  import { PlayerAvatar, QueryState } from '#lib/components/index.js'
  import { POSITION_LABELS } from '../profile/index.js'
  import { createCardQuery } from './queries'
  import SkillRow from './SkillRow.svelte'

  const { playerId }: { playerId: string } = $props()
  const card = createCardQuery(() => playerId)
  const totals = $derived(
    card.data
      ? [
          { label: 'Partidos', value: card.data.played },
          { label: 'Goles', value: card.data.goals },
          { label: 'Asistencias', value: card.data.assists },
          { label: 'MVP', value: card.data.mvps },
        ]
      : [],
  )
</script>

{#if card.data}
  {@const position = card.data.avatar.preferredPosition}
  <header class="turf grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-4 px-5 pt-5">
    <PlayerAvatar avatar={card.data.avatar} animated class="h-56 sm:h-72" />
    <div class="self-center">
      {#if card.data.overall !== null}
        <p class="font-poster text-7xl leading-none font-extrabold text-card">
          {card.data.overall}<span class="sr-only"> de 5 en promedio</span>
        </p>
      {/if}
      <h1
        class="mt-2 text-3xl leading-none font-extrabold break-words uppercase italic sm:text-5xl"
      >
        {card.data.name}
      </h1>
      {#if position}<p class="mt-2">{POSITION_LABELS[position]}</p>{/if}
      {#if card.data.isSelf}
        <a
          class="mt-2 inline-flex min-h-11 items-center underline"
          href={resolve('/(app)/profile')}
        >
          Cambiar mi jugador
        </a>
      {/if}
    </div>
  </header>
  <dl class="grid grid-cols-4 bg-pitch-deep text-center text-white">
    {#each totals as total (total.label)}
      <div class="flex flex-col-reverse py-3">
        <dt class="text-sm">{total.label}</dt>
        <dd class="font-poster text-3xl leading-none font-extrabold">{total.value}</dd>
      </div>
    {/each}
  </dl>

  <section class="mt-8" aria-labelledby="skills">
    <h2 id="skills">Habilidades</h2>
    <p class="mb-2 text-muted">
      {card.data.isSelf
        ? 'Ponte tu puntaje. Tus compañeros dirán si están de acuerdo, y manda su promedio.'
        : 'Di si estás de acuerdo o pon otro puntaje. No se muestra quién opinó qué.'}
    </p>
    <ul class="divide-y divide-line">
      {#each card.data.skills as skill (skill.skill)}
        <SkillRow card={card.data} {skill} />
      {/each}
    </ul>
  </section>
{:else}
  <QueryState query={card} />
{/if}
