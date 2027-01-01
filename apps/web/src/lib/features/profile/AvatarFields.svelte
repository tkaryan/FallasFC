<script lang="ts">
  import { PlayerAvatar, TextField } from '#lib/components/index.js'
  import { HAIR_COLORS, HAIR_STYLES, SKIN_TONES } from '#lib/utils/sprite.js'
  import type { PlayerPosition } from '@fallas-fc/contracts'
  import type { AvatarValues } from './profile-form'
  import { toAvatar } from './profile-form'

  interface Props {
    values: AvatarValues
    /** Goalkeepers wear a different shirt. */
    position: PlayerPosition | null
    numberError?: string | undefined
  }

  let { values = $bindable(), position, numberError }: Props = $props()
  const avatar = $derived(toAvatar(values, position))
</script>

{#snippet swatches(legend: string, field: 'skinTone' | 'hairColor', colors: string[])}
  <fieldset>
    <legend class="font-medium">{legend}</legend>
    <div class="mt-1 flex gap-2">
      {#each colors as color, index (color)}
        <input
          type="radio"
          name={field}
          value={String(index)}
          bind:group={values[field]}
          aria-label="{legend} {index + 1}"
          class="size-11 appearance-none rounded-lg border-2 border-line checked:border-ink checked:ring-4 checked:ring-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pitch"
          style:background-color={color}
        />
      {/each}
    </div>
  </fieldset>
{/snippet}

<div class="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
  <div class="turf flex items-end justify-center pt-4">
    <PlayerAvatar {avatar} animated class="h-36 sm:h-52" />
  </div>
  <div class="space-y-4">
    {@render swatches('Piel', 'skinTone', SKIN_TONES)}
    <fieldset>
      <legend class="font-medium">Peinado</legend>
      <div class="mt-1 grid grid-cols-5 gap-2">
        {#each HAIR_STYLES as style, index (style)}
          <label
            class="flex cursor-pointer flex-col items-center rounded-lg border-2 border-line bg-surface py-2 text-sm has-checked:border-card has-checked:bg-card has-focus-visible:outline-2 has-focus-visible:outline-pitch"
          >
            <input
              type="radio"
              name="hairStyle"
              value={String(index)}
              bind:group={values.hairStyle}
              class="sr-only"
            />
            <PlayerAvatar avatar={{ ...avatar, hairStyle: index }} class="h-16" />
            {style}
          </label>
        {/each}
      </div>
    </fieldset>
    {@render swatches('Color de pelo', 'hairColor', HAIR_COLORS)}
    <TextField
      label="Número de camiseta (opcional)"
      name="jerseyNumber"
      inputmode="numeric"
      maxlength={2}
      bind:value={values.jerseyNumber}
      error={numberError}
    />
  </div>
</div>
