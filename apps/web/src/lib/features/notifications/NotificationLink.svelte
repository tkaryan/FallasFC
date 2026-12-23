<script lang="ts">
  import { resolve } from '$app/paths'
  import { session } from '../auth/index.js'
  import { createUnreadQuery } from './queries'

  const unread = createUnreadQuery(() => session.status === 'authenticated')
  const count = $derived(unread.data?.count ?? 0)
</script>

<a class="underline" href={resolve('/(app)/notifications')}>
  Avisos{count > 0 ? ` (${count})` : ''}
</a>
