<script lang="ts">
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import type { Match } from '@fallas-fc/contracts'
  import { createMutation } from '@tanstack/svelte-query'
  import { money } from './labels'
  import { createInvitation } from './queries'

  const { match }: { match: Match } = $props()

  // The token goes after `#`, which browsers never send to a server.
  const invite = createMutation(() => ({
    mutationFn: async () => {
      const { token } = await createInvitation(match.id)
      return `${location.origin}${resolve('/invite')}#${token}`
    },
  }))

  const whatsappUrl = (link: string) =>
    `https://wa.me/?text=${encodeURIComponent(
      `${match.name} · ${formatDateTime(match.startsAt)} en ${match.venueName} (${money(match.pricePerPerson)}). Apúntate: ${link}`,
    )}`
</script>

<h3 class="mt-6 mb-2 font-semibold">Invitar a alguien con cuenta propia</h3>
{#if invite.error}<Alert tone="danger">{apiErrorMessage(invite.error)}</Alert>{/if}
{#if invite.data}
  <p class="mb-2 rounded-lg border border-line bg-surface p-3 text-sm break-all">{invite.data}</p>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
  <a class="underline" href={whatsappUrl(invite.data)} target="_blank" rel="noreferrer external">
    Compartir por WhatsApp
  </a>
{:else}
  <Button
    variant="secondary"
    disabled={invite.isPending}
    onclick={() => {
      invite.mutate()
    }}
  >
    Crear enlace de invitación
  </Button>
{/if}
