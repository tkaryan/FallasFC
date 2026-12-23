# Fallas FC Web

Frontend built with Svelte 5, SvelteKit, TypeScript, and Tailwind CSS.

## Architecture

- Organize features inside `src/lib/features`.
- Keep reusable components in `components`.
- Centralize API communication.
- Keep pages focused on composition.
- Separate presentation logic from data access.
- Use `index.ts` as the public API of each feature.

## Svelte

- Use Svelte 5 and Runes.
- Use `$state` for reactive state.
- Use `$derived` for derived values.
- Reserve `$effect` for side effects.
- Type component props.
- Avoid duplicated state.
- Use TanStack Query for remote state.

## Interface

- Design Mobile First.
- Maintain a responsive experience.
- Reuse existing components before creating new ones.
- Respect design tokens.
- Avoid inconsistent colors and styles.
- Consider accessibility and keyboard navigation.

## UI States

Every asynchronous operation must account for:

- Loading.
- Success.
- Empty state, when applicable.
- Error.
- Retry, when applicable.

## Dates and Currency

- Receive timestamps in UTC.
- Display dates using `America/Lima` by default.
- Use `Intl.DateTimeFormat`.
- Use `Intl.NumberFormat` for PEN amounts.
- Avoid manual time zone conversions.

## API Communication

- Use the typed Hono client.
- Reuse shared contracts.
- Do not duplicate backend interfaces unnecessarily.
- Do not rely solely on frontend validations.
- Do not expose secrets or private credentials.

## Payments

Visible statuses are exclusively:

- Pending.
- Under Review.
- Confirmed.

Do not show other players' private financial information without authorization.

## Verification

- `bun lint`
- `bun test`
- `bun typecheck`
