<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, ConfirmButton, PlayerAvatar, QueryState } from '#lib/components/index.js'
  import {
    isHomeSpot,
    MAX_PITCH_SIZE,
    MIN_PITCH_SIZE,
    type Lineup,
    type LineupPlayer,
    type Spot,
  } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { tick } from 'svelte'
  import { drawTeams, fitToPitch, movePlayer } from './lineup'
  import { createLineupQuery, matchKeys, saveLineup } from './queries'

  const { matchId }: { matchId: string } = $props()
  const queryClient = useQueryClient()
  const lineup = createLineupQuery(() => matchId)
  const key = $derived(matchKeys.lineup(matchId))
  const canEdit = $derived(lineup.data?.canEdit ?? false)
  const pitchSize = $derived(lineup.data?.pitchSize ?? MIN_PITCH_SIZE)
  const players = $derived(lineup.data?.players ?? [])
  const onPitch = $derived(players.filter((player) => player.spot))
  const bench = $derived(players.filter((player) => !player.spot))
  const sizes = Array.from(
    { length: MAX_PITCH_SIZE - MIN_PITCH_SIZE + 1 },
    (_, index) => MIN_PITCH_SIZE + index,
  )

  let pitch = $state<HTMLElement>()
  let selected = $state<string | null>(null)
  let warning = $state<string | null>(null)
  let drag = $state<{ id: string; startX: number; startY: number; x: number; y: number } | null>(
    null,
  )
  // The browser also sends a click when a drag ends.
  let hasDragged = false

  const save = createMutation(() => ({
    mutationFn: (next: Lineup) => saveLineup(matchId, next),
    // One at a time and in order: the last move is the one that stays.
    scope: { id: `lineup-${matchId}` },
    onError: () => queryClient.invalidateQueries({ queryKey: key }),
  }))

  function change(next: Partial<Pick<Lineup, 'players' | 'pitchSize'>>) {
    if (!lineup.data) return
    const updated = { ...lineup.data, ...next }
    warning = null
    void queryClient.cancelQueries({ queryKey: key })
    queryClient.setQueryData(key, updated)
    save.mutate(updated)
  }

  function move(id: string, spot: Spot | null) {
    const next = movePlayer(players, id, spot, pitchSize)
    if (next) change({ players: next })
    else
      warning = `Ese lado ya tiene ${String(pitchSize)} jugadores. Suéltalo sobre alguien para cambiarlos.`
    selected = null
  }

  /** `null` outside the pitch. */
  function spotAt(clientX: number, clientY: number): Spot | null {
    if (!pitch) return null
    const area = pitch.getBoundingClientRect()
    const x = ((clientX - area.left) / area.width) * 100
    const y = ((clientY - area.top) / area.height) * 100
    return x < 0 || x > 100 || y < 0 || y > 100 ? null : { x, y }
  }

  function grab(event: PointerEvent & { currentTarget: HTMLElement }, id: string) {
    hasDragged = false
    if (!canEdit || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag = { id, startX: event.clientX, startY: event.clientY, x: 0, y: 0 }
  }

  function follow(event: PointerEvent) {
    if (!drag) return
    const x = event.clientX - drag.startX
    const y = event.clientY - drag.startY
    // Small shakes of the finger are still a tap.
    if (!hasDragged && Math.hypot(x, y) < 6) return
    hasDragged = true
    drag = { ...drag, x, y }
  }

  function release(event: PointerEvent & { currentTarget: HTMLElement }) {
    if (!drag) return
    const { id } = drag
    const token = event.currentTarget.getBoundingClientRect()
    drag = null
    if (hasDragged) move(id, spotAt(token.left + token.width / 2, token.top + token.height / 2))
  }

  const STEPS: Record<string, Spot> = {
    ArrowUp: { x: 0, y: -4 },
    ArrowDown: { x: 0, y: 4 },
    ArrowLeft: { x: -4, y: 0 },
    ArrowRight: { x: 4, y: 0 },
  }

  async function press(event: KeyboardEvent, { participantId, spot }: LineupPlayer) {
    const step = STEPS[event.key]
    if (!canEdit || (!step && event.key !== 'Delete')) return
    event.preventDefault()
    if (!step) move(participantId, null)
    else move(participantId, spot ? { x: spot.x + step.x, y: spot.y + step.y } : { x: 50, y: 60 })
    // Entering or leaving the pitch draws the player again.
    await tick()
    document.getElementById(`token-${participantId}`)?.focus()
  }
</script>

{#snippet token(player: LineupPlayer)}
  {@const isDragged = drag?.id === player.participantId}
  {@const isSelected = selected === player.participantId}
  <button
    type="button"
    id="token-{player.participantId}"
    class={[
      'token flex w-15 flex-col items-center rounded-lg focus-visible:outline-2 focus-visible:outline-card',
      player.spot && 'absolute',
      canEdit && 'cursor-grab touch-none select-none',
      isDragged && 'z-20 cursor-grabbing',
    ]}
    style:left={player.spot && `${String(player.spot.x)}%`}
    style:top={player.spot && `${String(player.spot.y)}%`}
    style:translate={player.spot && '-50% -50%'}
    style:transform={isDragged && drag
      ? `translate(${String(drag.x)}px, ${String(drag.y)}px) scale(1.15)`
      : undefined}
    disabled={!canEdit}
    aria-pressed={canEdit ? isSelected : undefined}
    onpointerdown={(event) => {
      grab(event, player.participantId)
    }}
    onpointermove={follow}
    onpointerup={release}
    onpointercancel={() => {
      drag = null
    }}
    onclick={() => {
      if (!hasDragged) selected = isSelected ? null : player.participantId
    }}
    onkeydown={(event) => press(event, player)}
  >
    <PlayerAvatar class="pointer-events-none h-10" avatar={player.avatar} />
    <span
      class={[
        'max-w-full truncate px-1 font-poster text-xs leading-4 font-bold',
        isSelected
          ? 'bg-card text-ink'
          : player.spot && !isHomeSpot(player.spot)
            ? 'bg-pitch-deep text-white'
            : 'bg-surface text-ink',
      ]}
    >
      {player.name}
    </span>
  </button>
{/snippet}

<section class="mt-8" aria-labelledby="lineup">
  <h2 id="lineup" class="mb-3">Formación</h2>
  {#if !lineup.data}
    <QueryState query={lineup} />
  {:else if !canEdit && onPitch.length === 0}
    <p class="text-muted">Todavía no se armó la formación.</p>
  {:else}
    {#if canEdit}
      <fieldset class="mb-3">
        <legend class="mb-1 text-sm text-muted">Tipo de cancha</legend>
        <div class="flex max-w-md">
          {#each sizes as size (size)}
            <button
              type="button"
              class={[
                'min-h-11 flex-1 font-poster text-lg font-bold focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-card',
                size === pitchSize ? 'bg-card text-ink' : 'bg-pitch-deep text-white',
              ]}
              aria-pressed={size === pitchSize}
              aria-label="Fútbol {size}"
              onclick={() => {
                change({ pitchSize: size, players: fitToPitch(players, size) })
              }}
            >
              {size}
            </button>
          {/each}
        </div>
      </fieldset>
    {/if}
    <p class="mb-2 font-poster text-xl font-bold">{pitchSize} vs {pitchSize}</p>
    {#if save.error}<Alert tone="danger">{apiErrorMessage(save.error)}</Alert>{/if}

    <div class="flex flex-col gap-4 md:flex-row">
      <div class="pitch relative w-full max-w-md shrink-0" bind:this={pitch}>
        <svg
          class="absolute inset-0 size-full"
          viewBox="0 0 68 102"
          fill="none"
          stroke="white"
          stroke-opacity="0.7"
          stroke-width="0.4"
          aria-hidden="true"
        >
          <path
            d="M2 2h64v98H2z M2 51h64 M16 2v14h36V2 M26 2v5h16V2 M16 100V86h36v14 M26 100v-5h16v5"
          />
          <circle cx="34" cy="51" r="8" />
          <circle cx="34" cy="51" r="0.4" fill="white" />
        </svg>
        {#if selected}
          <button
            type="button"
            class="absolute inset-0 size-full cursor-crosshair"
            aria-label="Poner aquí al jugador elegido"
            tabindex="-1"
            onclick={(event) => {
              if (selected) move(selected, spotAt(event.clientX, event.clientY))
            }}
          ></button>
        {/if}
        {#each onPitch as player (player.participantId)}{@render token(player)}{/each}
      </div>

      <div class="min-w-0 flex-1">
        {#if warning}<div class="mb-3"><Alert tone="danger">{warning}</Alert></div>{/if}
        {#if canEdit || bench.length > 0}
          <h3 class="mb-2 font-semibold">Banca</h3>
          {#if bench.length > 0}
            <div class="flex flex-wrap gap-2 rounded-lg bg-sage p-3">
              {#each bench as player (player.participantId)}{@render token(player)}{/each}
            </div>
          {:else}
            <p class="text-muted">
              {players.length > 0
                ? 'Todos están en la cancha.'
                : 'Aún no hay jugadores confirmados.'}
            </p>
          {/if}
        {/if}
        {#if canEdit && players.length > 0}
          <p class="mt-3 text-sm text-muted">
            Arrastra a cada jugador a su puesto, o tócalo y luego toca la cancha. Se guarda solo.
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            {#if selected && onPitch.some((player) => player.participantId === selected)}
              <Button
                variant="secondary"
                onclick={() => {
                  if (selected) move(selected, null)
                }}
              >
                Mandar a la banca
              </Button>
            {/if}
            {#if onPitch.length > 0}
              <ConfirmButton
                label="Sortear equipos"
                describe="Sortear equipos de nuevo"
                onconfirm={() => {
                  change({ players: drawTeams(players, pitchSize) })
                }}
              />
              <ConfirmButton
                label="Vaciar cancha"
                describe="Vaciar la cancha"
                onconfirm={() => {
                  change({ players: players.map((player) => ({ ...player, spot: null })) })
                }}
              />
            {:else}
              <Button
                onclick={() => {
                  change({ players: drawTeams(players, pitchSize) })
                }}
              >
                Sortear equipos
              </Button>
            {/if}
          </div>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .pitch {
    aspect-ratio: 68 / 102;
    background: repeating-linear-gradient(
      0deg,
      var(--color-pitch) 0 calc(100% / 12),
      #2c6644 calc(100% / 12) calc(100% / 6)
    );
  }
  @media (prefers-reduced-motion: no-preference) {
    .token {
      transition:
        left 0.25s ease-out,
        top 0.25s ease-out;
    }
  }
</style>
