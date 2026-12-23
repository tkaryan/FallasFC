<script lang="ts">
  import type { FormState } from '#lib/utils/form.svelte.js'
  import type { Snippet } from 'svelte'
  import Alert from './Alert.svelte'
  import Button from './Button.svelte'

  interface Props {
    form: FormState
    submitLabel: string
    submittingLabel: string
    children: Snippet
  }

  const { form, submitLabel, submittingLabel, children }: Props = $props()
</script>

<!--
  Until the page is interactive the browser would submit the form by itself. The disabled
  button prevents it, and `post` guarantees that a password never ends up in the URL.
-->
<form class="space-y-4" method="post" onsubmit={form.submit} novalidate>
  {#if form.formError}<Alert tone="danger">{form.formError}</Alert>{/if}
  {@render children()}
  <Button type="submit" class="w-full" disabled={!form.canSubmit}>
    {form.isSubmitting ? submittingLabel : submitLabel}
  </Button>
</form>
