<script lang="ts">
  import { resolve } from '$app/paths'
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Alert, Button, CopyLink, Modal, buttonClass } from '#lib/components/index.js'
  import { formatDateTime } from '#lib/utils/date.js'
  import type { Match } from '@fallas-fc/contracts'
  import { createMutation } from '@tanstack/svelte-query'
  import { money } from './labels'
  import { createInvitation } from './queries'

  const { match }: { match: Match } = $props()
  let isOpen = $state(false)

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

<Button
  variant="secondary"
  size="sm"
  aria-label="Enlace de invitación"
  onclick={() => {
    isOpen = true
    if (!invite.data && !invite.isPending) invite.mutate()
  }}
>
  Enlace
</Button>

{#if isOpen}
  <Modal
    title="Enlace de invitación"
    lightDismiss
    onclose={() => {
      isOpen = false
    }}
  >
    <p class="mb-3 text-muted">Para alguien con cuenta propia. Vence cuando empieza el partido.</p>
    {#if invite.data}
      <CopyLink url={invite.data} />
      <!-- eslint-disable svelte/no-navigation-without-resolve -- external link -->
      <a
        class={['mt-2', buttonClass()]}
        href={whatsappUrl(invite.data)}
        target="_blank"
        rel="noreferrer external"
      >
        Compartir por WhatsApp
      </a>
      <!-- eslint-enable svelte/no-navigation-without-resolve -->
    {:else if invite.error}
      <Alert tone="danger">{apiErrorMessage(invite.error)}</Alert>
      <Button
        class="mt-3"
        onclick={() => {
          invite.mutate()
        }}
      >
        Reintentar
      </Button>
    {:else}
      <p class="text-muted" role="status">Creando el enlace…</p>
    {/if}
  </Modal>
{/if}
