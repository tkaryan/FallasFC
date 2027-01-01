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
  import { tick, type Snippet } from 'svelte'
  import { drawTeams, fitToPitch, movePlayer } from './lineup'
  import { createLineupQuery, matchKeys, saveLineup } from './queries'

  interface Props {
    matchId: string
    /** What a phone shows. On a desktop both are side by side. */
    view: 'pitch' | 'players'
    /** List of players, next to the pitch. */
    children: Snippet
  }

  const { matchId, view, children }: Props = $props()
  const queryClient = useQueryClient()
  const lineup = createLineupQuery(() => matchId)
  const key = $derived(matchKeys.lineup(matchId))
  const canEdit = $derived(lineup.data?.canEdit ?? false)
  const pitchSize = $derived(lineup.data?.pitchSize ?? MIN_PITCH_SIZE)
  const players = $derived(lineup.data?.players ?? [])
  const onPitch = $derived(players.filter((player) => player.spot))
  const bench = $derived(players.filter((player) => !player.spot))
  const showsPitch = $derived(canEdit || onPitch.length > 0)
  const hidesPitch = $derived(view !== 'pitch' && 'max-lg:hidden')
  const selectedOnPitch = $derived(
    onPitch.find((player) => player.participantId === selected)?.participantId,
  )
  const sizes = Array.from(
    { length: MAX_PITCH_SIZE - MIN_PITCH_SIZE + 1 },
    (_, index) => MIN_PITCH_SIZE + index,
  )

  let pitch = $state<HTMLElement>()
  let selected = $state<string | null>(null)
  let warning = $state<string | null>(null)
  interface Drag {
    player: LineupPlayer
    /** Where the player was when it was grabbed. */
    from: DOMRect
    startX: number
    startY: number
    x: number
    y: number
  }
  let drag = $state.raw<Drag | null>(null)
  const isDragging = $derived(drag !== null && (drag.x !== 0 || drag.y !== 0))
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

  function grab(event: PointerEvent & { currentTarget: HTMLElement }, player: LineupPlayer) {
    hasDragged = false
    if (!canEdit || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag = {
      player,
      from: event.currentTarget.getBoundingClientRect(),
      startX: event.clientX,
      startY: event.clientY,
      x: 0,
      y: 0,
    }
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

  function release() {
    if (!drag) return
    const { player, from, x, y } = drag
    drag = null
    if (!hasDragged) return
    move(
      player.participantId,
      spotAt(from.left + x + from.width / 2, from.top + y + from.height / 2),
    )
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

{#snippet figure(player: LineupPlayer, isSelected: boolean)}
  <PlayerAvatar
    class="pointer-events-none h-[clamp(1.75rem,10cqw,2.5rem)]"
    avatar={player.avatar}
  />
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
{/snippet}

{#snippet token(player: LineupPlayer)}
  {@const isSelected = selected === player.participantId}
  <button
    type="button"
    id="token-{player.participantId}"
    class={[
      'token flex shrink-0 flex-col items-center rounded-lg focus-visible:outline-2 focus-visible:outline-card',
      player.spot && 'absolute',
      // On the bench a finger moving up or down scrolls it.
      canEdit && ['cursor-grab select-none', player.spot ? 'touch-none' : 'touch-pan-y'],
      isDragging && drag?.player.participantId === player.participantId && 'opacity-30',
    ]}
    style:left={player.spot && `${String(player.spot.x)}%`}
    style:top={player.spot && `${String(player.spot.y)}%`}
    style:translate={player.spot && '-50% -50%'}
    disabled={!canEdit}
    aria-pressed={canEdit ? isSelected : undefined}
    onpointerdown={(event) => {
      grab(event, player)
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
    {@render figure(player, isSelected)}
  </button>
{/snippet}

<section aria-labelledby="lineup">
  <h2 id="lineup" class="sr-only">Formación</h2>
  {#if !lineup.data || !showsPitch}
    <div class={['lg:mb-6', view !== 'pitch' && 'max-lg:hidden']}>
      {#if lineup.data}
        <p class="text-muted">Todavía no se armó la formación.</p>
      {:else}
        <QueryState query={lineup} />
      {/if}
    </div>
    <div class={view !== 'players' ? 'max-lg:hidden' : ''}>{@render children()}</div>
  {:else}
    <div class={['board', view === 'players' && 'only-players']}>
      <div
        class={[
          'tools flex min-h-9 flex-wrap items-center gap-2 pointer-coarse:min-h-11',
          hidesPitch,
        ]}
      >
        {#if canEdit}
          <select
            class="min-h-9 rounded-lg border border-line px-2 font-poster text-lg font-bold focus-visible:outline-2 focus-visible:outline-pitch pointer-coarse:min-h-11"
            aria-label="Tipo de cancha"
            value={pitchSize}
            onchange={(event) => {
              const size = Number(event.currentTarget.value)
              change({ pitchSize: size, players: fitToPitch(players, size) })
            }}
          >
            {#each sizes as size (size)}<option value={size}>{size} vs {size}</option>{/each}
          </select>
        {:else}
          <p class="font-poster text-xl font-bold">{pitchSize} vs {pitchSize}</p>
        {/if}
        {#if canEdit && selectedOnPitch}
          <Button
            variant="secondary"
            size="sm"
            onclick={() => {
              move(selectedOnPitch, null)
            }}
          >
            Mandar a la banca
          </Button>
        {:else if canEdit && onPitch.length > 0}
          <ConfirmButton
            label="Sortear"
            describe="Sortear equipos de nuevo"
            size="sm"
            onconfirm={() => {
              change({ players: drawTeams(players, pitchSize) })
            }}
          />
          <ConfirmButton
            label="Vaciar"
            describe="Vaciar la cancha"
            size="sm"
            onconfirm={() => {
              change({ players: players.map((player) => ({ ...player, spot: null })) })
            }}
          />
        {:else if canEdit && players.length > 0}
          <Button
            size="sm"
            onclick={() => {
              change({ players: drawTeams(players, pitchSize) })
            }}
          >
            Sortear equipos
          </Button>
        {/if}
      </div>

      <div class={['pitch relative', hidesPitch]} bind:this={pitch}>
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

      {#if canEdit || bench.length > 0}
        <div class={['bench relative rounded-lg bg-sage lg:p-2', hidesPitch]}>
          <div
            class="absolute inset-0 flex flex-col gap-1 overflow-y-auto p-0.5 lg:static lg:max-h-36 lg:flex-row lg:flex-wrap lg:gap-2"
          >
            <h3 class="w-full text-center text-sm font-semibold lg:w-auto lg:pt-1">Banca</h3>
            {#each bench as player (player.participantId)}
              {@render token(player)}
            {:else}
              <p class="text-center text-xs text-muted lg:pt-1.5 lg:text-sm">
                {players.length > 0
                  ? 'Todos están en la cancha.'
                  : 'Aún no hay jugadores confirmados.'}
              </p>
            {/each}
          </div>
        </div>
      {/if}

      <div class={['help text-sm text-muted', hidesPitch]}>
        {#if save.error}<Alert tone="danger">{apiErrorMessage(save.error)}</Alert>{/if}
        {#if warning}
          <Alert tone="danger">{warning}</Alert>
        {:else if canEdit && players.length > 0}
          <p>Arrastra a cada jugador, o tócalo y luego toca la cancha. Se guarda solo.</p>
        {/if}
      </div>

      <div class={['players relative', view !== 'players' && 'max-lg:hidden']}>
        <!-- It never makes the board taller: a long list scrolls inside. -->
        <div class="lg:absolute lg:inset-0">{@render children()}</div>
      </div>
    </div>
  {/if}
</section>

{#if drag && isDragging}
  <!-- Above everything: the bench scrolls and would cut off a player on its way out. -->
  <div
    class="token pointer-events-none fixed z-50 flex flex-col items-center"
    style:left="{drag.from.left + drag.x}px"
    style:top="{drag.from.top + drag.y}px"
    style:width="{drag.from.width}px"
    aria-hidden="true"
  >
    {@render figure(drag.player, selected === drag.player.participantId)}
  </div>
{/if}

<style>
  .board {
    --pitch-width: min(100vw - 7.5rem, max(15rem, (100svh - 20rem) * 2 / 3));
    display: grid;
    grid-template:
      'tools tools' auto
      'pitch bench' auto
      'help help' auto
      'players players' auto
      / auto minmax(4rem, 1fr);
    gap: 0.5rem;
  }
  .tools {
    grid-area: tools;
  }
  .bench {
    grid-area: bench;
  }
  .help {
    grid-area: help;
  }
  .players {
    grid-area: players;
  }
  .pitch {
    grid-area: pitch;
    align-self: start;
    /* The players on it shrink with it. */
    container-type: inline-size;
    width: var(--pitch-width);
    aspect-ratio: 68 / 102;
    background: repeating-linear-gradient(
      0deg,
      var(--color-pitch) 0 calc(100% / 12),
      #2c6644 calc(100% / 12) calc(100% / 6)
    );
  }
  .token {
    width: clamp(2.75rem, 19cqw, 3.75rem);
  }
  /* Without the pitch, its empty rows would still leave their gaps. */
  @media (width < 64rem) {
    .only-players {
      display: block;
    }
  }
  @media (width >= 64rem) {
    .board {
      --pitch-width: min(30rem, max(17rem, (100dvh - 15.5rem) * 2 / 3));
      grid-template:
        'pitch tools' auto
        'pitch bench' auto
        'pitch help' auto
        'pitch players' minmax(14rem, 1fr)
        / auto minmax(0, 1fr);
      gap: 0.75rem 1.5rem;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .pitch .token {
      transition:
        left 0.25s ease-out,
        top 0.25s ease-out;
    }
  }
</style>
