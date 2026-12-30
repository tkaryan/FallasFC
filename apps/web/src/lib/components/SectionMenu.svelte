<script lang="ts">
  import { page } from '$app/state'
  import { currentSection, SECTION_PARAM } from '#lib/utils/section.js'

  /** Menu of the sections of a page. The choice lives in the URL, so it can be shared. */
  const { label, sections }: { label: string; sections: Record<string, string> } = $props()
  const current = $derived(currentSection(page.url, sections))
</script>

<nav class="sticky top-0 z-10 mt-4 bg-pitch-deep" aria-label={label}>
  <ul class="flex">
    <!-- eslint-disable svelte/no-navigation-without-resolve -- same page: only the query changes -->
    {#each Object.entries(sections) as [id, text] (id)}
      <li class="min-w-0 flex-1">
        <a
          class={[
            'flex min-h-12 items-center justify-center px-1 font-poster font-bold focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current',
            current === id ? 'bg-card text-ink' : 'text-white hover:bg-pitch',
          ]}
          href="?{SECTION_PARAM}={id}"
          aria-current={current === id ? 'page' : undefined}
          data-sveltekit-noscroll
          data-sveltekit-replacestate
        >
          {text}
        </a>
      </li>
    {/each}
  </ul>
</nav>
