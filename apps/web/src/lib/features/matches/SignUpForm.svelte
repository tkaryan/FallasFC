<script lang="ts">
  import { apiErrorMessage } from '#lib/api/response.js'
  import { Button, Form, ReceiptInput, SelectField, TextField } from '#lib/components/index.js'
  import { createForm } from '#lib/utils/form.svelte.js'
  import type { Match, SignUp } from '@fallas-fc/contracts'
  import { createMutation, useQueryClient } from '@tanstack/svelte-query'
  import { untrack } from 'svelte'
  import { guestField, signUpFormSchema, toSignUpValues } from './forms'
  import { METHOD_LABELS, money } from './labels'
  import { matchKeys, signUp, type SignUpTarget } from './queries'

  interface Props {
    target: SignUpTarget
    match: Pick<Match, 'pricePerPerson' | 'recipient' | 'receiptMethods'>
    /** False to bring guests only. */
    self?: boolean
    maxGuests?: number
    onsuccess?: (match: Match) => Promise<void> | void
  }

  const { target, match, self = true, maxGuests = 0, onsuccess }: Props = $props()
  const queryClient = useQueryClient()
  let guests = $state(untrack(() => (self ? 0 : 1)))
  let receipt = $state<File | null>(null)
  let receiptError = $state<string | null>(null)
  // Kept until the server answers, so that retrying does not sign up twice.
  let idempotencyKey = crypto.randomUUID()

  const form = createForm({
    initial: untrack(() => toSignUpValues(maxGuests, match.receiptMethods[0] ?? 'YAPE')),
    schema: untrack(() => signUpFormSchema(() => guests)),
    onSubmit: async (values) => {
      if (!receipt) {
        receiptError = 'Adjunta la captura para continuar.'
        return
      }
      const body: SignUp = { ...values, self: untrack(() => self), idempotencyKey }
      const signedUp = await signUp(
        untrack(() => target),
        body,
        receipt,
      )
      idempotencyKey = crypto.randomUUID()
      receipt = null
      receiptError = null
      form.reset()
      await onsuccess?.(signedUp)
      await queryClient.invalidateQueries({ queryKey: matchKeys.all })
    },
    errorMessage: apiErrorMessage,
  })

  const total = $derived((Number(match.pricePerPerson) * (guests + (self ? 1 : 0))).toFixed(2))
  const options = $derived(
    Object.fromEntries(match.receiptMethods.map((method) => [method, METHOD_LABELS[method]])),
  )

  const copy = createMutation(() => ({
    mutationFn: (phone: string) => navigator.clipboard.writeText(phone),
  }))
</script>

<Form
  {form}
  submitLabel={self ? 'Enviar captura e inscribirme' : 'Enviar captura e inscribir'}
  submittingLabel="Enviando…"
>
  {#each { length: guests }, index (index)}
    <TextField
      label={guests > 1 ? `Nombre del invitado ${String(index + 1)}` : 'Nombre del invitado'}
      name={guestField(index)}
      bind:value={
        () => form.values[guestField(index)] ?? '',
        (value) => {
          form.values[guestField(index)] = value
        }
      }
      error={form.errors[guestField(index)]}
    />
  {/each}
  {#if maxGuests > 0}
    <div class="flex flex-wrap gap-2">
      {#if guests < maxGuests}
        <Button
          variant="secondary"
          onclick={() => {
            guests += 1
          }}
        >
          {guests === 0 ? 'Pagar también por un invitado' : 'Otro invitado'}
        </Button>
      {/if}
      {#if guests > (self ? 0 : 1)}
        <Button
          variant="secondary"
          onclick={() => {
            guests -= 1
          }}
        >
          Quitar invitado
        </Button>
      {/if}
    </div>
  {/if}

  <div class="rounded-lg bg-sage p-4">
    <p class="font-poster text-3xl font-bold" aria-live="polite">{money(total)}</p>
    {#if match.recipient}
      {@const { phone, holderName, provider } = match.recipient}
      <p>{provider === 'YAPE' ? 'Yape' : 'Plin'} a {holderName}</p>
      <div class="mt-2 flex flex-wrap items-center gap-3">
        <span class="text-lg font-semibold">{phone}</span>
        <Button
          variant="secondary"
          onclick={() => {
            copy.mutate(phone)
          }}
        >
          {copy.isSuccess ? 'Número copiado' : 'Copiar número'}
        </Button>
      </div>
    {:else}
      <p>Pregunta al organizador a qué número pagar.</p>
    {/if}
  </div>

  {#if match.receiptMethods.length > 1}
    <SelectField label="Pagué con" name="method" {options} bind:value={form.values.method} />
  {/if}
  <ReceiptInput bind:file={receipt} error={receiptError} />
</Form>
