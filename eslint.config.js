import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import svelte from 'eslint-plugin-svelte'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/** Forbids reaching into another module: only its `index.ts` is public. */
const onlyPublicModuleApi = (regex) => ({
  'no-restricted-imports': [
    'error',
    { patterns: [{ regex, message: "Import other modules through their public 'index.ts'." }] },
  ],
})

export default defineConfig(
  {
    ignores: [
      '**/node_modules/',
      '**/dist/',
      '**/build/',
      '**/.svelte-kit/',
      '**/coverage/',
      '**/.venv/',
    ],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  svelte.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.svelte'],
      },
    },
    rules: {
      eqeqeq: ['error', 'always'],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { parser: tseslint.parser },
    },
  },

  // Module boundaries (see docs/architecture.md)
  {
    files: ['apps/api/src/**/*.ts'],
    rules: onlyPublicModuleApi('(^|/)modules/[^/]+/.+'),
  },
  {
    files: ['apps/api/src/modules/*/*.ts'],
    rules: onlyPublicModuleApi(String.raw`^\.\./[^./][^/]*/.+`),
  },
  {
    files: ['apps/api/src/modules/*/*/**/*.ts'],
    rules: onlyPublicModuleApi(String.raw`^\.\./\.\./[^./][^/]*/.+`),
  },

  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  prettier,
  svelte.configs.prettier,
)
