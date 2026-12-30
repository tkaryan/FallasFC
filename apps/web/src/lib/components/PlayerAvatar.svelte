<script lang="ts">
  import { drawPlayer, type Run } from '#lib/utils/sprite.js'
  import type { Avatar } from '@fallas-fc/contracts'

  interface Props {
    avatar: Avatar
    /** Keeps the ball in the air. Without it there is no ball. */
    animated?: boolean
    class?: string
  }

  const { avatar, animated = false, class: className }: Props = $props()
  const player = $derived(drawPlayer(avatar))
</script>

{#snippet pixels(runs: Run[])}
  {#each runs as run, index (index)}
    <!-- The extra width hides the seams between neighbours when scaled. -->
    <rect x={run.x} y={run.y} width={run.width + 0.03} height="1.03" fill={run.color} />
  {/each}
{/snippet}

<!-- Decorative: the name is always written next to it. -->
<svg
  class={[className, animated && 'animated']}
  viewBox={animated ? '0 0 19 23' : '1 0 14 23'}
  shape-rendering="crispEdges"
  aria-hidden="true"
>
  <g class="standing">{@render pixels(player.standing)}</g>
  {#if animated}<g class="kicking">{@render pixels(player.kicking)}</g>{/if}
  <g class="body">
    {@render pixels(player.body)}
    <g transform="translate({8 - player.numberWidth * 0.4} 10.4) scale(0.8)">
      {@render pixels(player.number)}
    </g>
  </g>
  {#if animated}
    <g transform="translate(12.5 13)"><g class="ball">{@render pixels(player.ball)}</g></g>
  {/if}
</svg>

<style>
  .kicking {
    visibility: hidden;
  }
  @media (prefers-reduced-motion: no-preference) {
    .animated .ball {
      animation: juggle 0.9s infinite;
    }
    .animated .standing {
      animation: stand 0.9s step-end infinite;
    }
    .animated .kicking {
      animation: kick 0.9s step-end infinite;
    }
    .animated .body {
      animation: bob 0.9s step-end infinite;
    }
  }
  @keyframes juggle {
    0%,
    100% {
      transform: translateY(2px);
      animation-timing-function: cubic-bezier(0.2, 0.6, 0.4, 1);
    }
    50% {
      transform: translateY(-10px);
      animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);
    }
  }
  @keyframes stand {
    0%,
    88% {
      visibility: hidden;
    }
    18% {
      visibility: visible;
    }
  }
  @keyframes kick {
    0%,
    88% {
      visibility: visible;
    }
    18% {
      visibility: hidden;
    }
  }
  @keyframes bob {
    0%,
    88% {
      transform: translateY(0.5px);
    }
    18% {
      transform: none;
    }
  }
</style>
