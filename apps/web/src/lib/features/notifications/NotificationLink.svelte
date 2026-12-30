<script lang="ts">
  import { page } from '$app/state'
  import { resolve } from '$app/paths'
  import { session } from '../auth/index.js'
  import { createUnreadQuery } from './queries'

  const unread = createUnreadQuery(() => session.status === 'authenticated')
  const count = $derived(unread.data?.count ?? 0)
</script>

<a
  href={resolve('/(app)/notifications')}
  aria-current={page.route.id === '/(app)/notifications' ? 'page' : undefined}
>
  Avisos{count > 0 ? ` (${count})` : ''}
</a>
