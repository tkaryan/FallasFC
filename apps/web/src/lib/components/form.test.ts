import { expect, test } from 'bun:test'
import { Glob } from 'bun'
import { join } from 'node:path'

const SOURCE = join(import.meta.dir, '..', '..')

// Regression: a form sent before the page was interactive put its fields in the URL.
test('every form goes through Form.svelte, which never submits with GET', async () => {
  const withForm: string[] = []
  for await (const file of new Glob('**/*.svelte').scan(SOURCE)) {
    const code = await Bun.file(join(SOURCE, file)).text()
    if (/<form\b/.test(code)) withForm.push(file.replaceAll('\\', '/'))
  }
  expect(withForm).toEqual(['lib/components/Form.svelte'])

  const form = await Bun.file(join(import.meta.dir, 'Form.svelte')).text()
  expect(form).toMatch(/<form\b[^>]*method="post"/)
  expect(form).toContain('disabled={!form.canSubmit}')
})
