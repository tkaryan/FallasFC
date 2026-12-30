<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button } from '#lib/components/index.js'
  import type { PlayerCard } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { SCORES, SKILL_LABELS } from './labels'
  import { rateSkill, statsKeys } from './queries'

  const { card, skill }: { card: PlayerCard; skill: PlayerCard['skills'][number] } = $props()
  const queryClient = useQueryClient()
  let isOpen = $state(false)

  const rate = createMutation(() => ({
    mutationFn: (score: number) => rateSkill(card.playerId, { skill: skill.skill, score }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: statsKeys.card(card.playerId) })
      isOpen = false
    },
  }))

  const label = $derived(SKILL_LABELS[skill.skill])
  const value = $derived(skill.average ?? skill.own)
  const mine = $derived(card.isSelf ? skill.own : skill.mine)
  const summary = $derived.by(() => {
    if (value === null) return 'Sin puntaje'
    if (skill.raters === 0) return card.isSelf ? 'Lo dices tú' : `Lo dice ${card.name}`
    const votes = skill.raters === 1 ? '1 opinión' : `${String(skill.raters)} opiniones`
    if (skill.own === null) return votes
    return `${votes} · ${String(skill.agreeing)} de acuerdo con ${String(skill.own)}`
  })
</script>

<li class="py-3">
  <div class="flex items-baseline justify-between gap-3">
    <h3 class="font-poster text-xl font-bold">{label}</h3>
    <p class="font-poster text-2xl leading-none font-extrabold">
      {value ?? '–'}<span class="sr-only"> de 5</span>
    </p>
  </div>
  <div class="mt-1 flex gap-1" aria-hidden="true">
    {#each SCORES as step (step)}
      <span class="h-3 flex-1 bg-line">
        <span
          class="block h-full bg-pitch transition-[width] duration-300 motion-reduce:transition-none"
          style:width="{Math.min(Math.max((value ?? 0) - step + 1, 0), 1) * 100}%"
        ></span>
      </span>
    {/each}
  </div>
  <div class="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-2">
    <p class="text-sm text-muted">{summary}</p>
    <div class="flex gap-2">
      {#if !card.isSelf && skill.own !== null && skill.mine !== skill.own}
        <Button
          disabled={rate.isPending}
          aria-label="De acuerdo con {label} {skill.own}"
          onclick={() => {
            if (skill.own !== null) rate.mutate(skill.own)
          }}
        >
          De acuerdo
        </Button>
      {/if}
      <Button
        variant="secondary"
        aria-expanded={isOpen}
        aria-label="{card.isSelf ? 'Mi puntaje' : 'Mi opinión'} en {label}"
        onclick={() => {
          isOpen = !isOpen
        }}
      >
        {mine === null ? 'Puntuar' : `Mi puntaje: ${String(mine)}`}
      </Button>
    </div>
  </div>
  {#if isOpen}
    <div class="mt-2 flex gap-1" role="group" aria-label="Puntaje en {label}, de 1 a 5">
      {#each SCORES as score (score)}
        <button
          type="button"
          class={[
            'min-h-12 flex-1 rounded-lg border-2 font-poster text-xl font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pitch',
            mine === score ? 'border-card bg-card' : 'border-line bg-surface hover:border-pitch',
          ]}
          aria-pressed={mine === score}
          disabled={rate.isPending}
          onclick={() => {
            rate.mutate(score)
          }}
        >
          {score}
        </button>
      {/each}
    </div>
  {/if}
  {#if rate.error}<Alert tone="danger">{apiErrorMessage(rate.error)}</Alert>{/if}
</li>
