<script lang="ts">
  import NotificationList from './NotificationList.svelte'
  import PushToggle from './PushToggle.svelte'
</script>

<NotificationList>
  {#snippet heading()}<h1 class="text-2xl font-bold">Avisos</h1>{/snippet}
</NotificationList>
<div class="mt-6"><PushToggle /></div>
