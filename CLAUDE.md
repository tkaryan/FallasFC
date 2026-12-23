# Fallas FC

Web application for organizing football matches, managing participants, guests, and payments via Yape and Plin.

## Stack

- Bun as runtime and package manager.
- TypeScript in strict mode.
- Hono for the backend.
- Svelte 5 and SvelteKit for the frontend.
- PostgreSQL and Drizzle ORM.
- Supabase Auth and Storage.
- Zod for validations.

## Mandatory Verification

Before finishing any code change, run:

- `bun lint`
- `bun test`
- `bun typecheck`

When modifying production configuration, dependencies, or bundling, also run:

- `bun run build`

Fix any errors introduced by the changes.
Explicitly report any verification that could not be executed or that failed.

Do not claim a task is finished without verifying it.

## Team Decisions

- Use Bun exclusively for package management.
- Do not add dependencies without prior consultation.
- Keep TypeScript in strict mode.
- Use English for code, variables, and file names.
- Use Spanish for user-facing text.
- Store timestamps in UTC.
- Convert dates to the corresponding time zone in the UI.
- Use `America/Lima` as the default time zone.
- Maintain `index.ts` as the public API of each module.
- Avoid internal imports between modules.
- Keep business logic in the backend.
- Share reusable contracts and validations.
- Do not duplicate existing logic.

## Architecture

- Maintain a modular monolith.
- Organize code by features.
- Separate presentation, business logic, and persistence.
- Encapsulate external integrations behind interfaces.
- Avoid unnecessary abstractions.
- Consult before modifying architectural decisions.

## Code Quality

- Avoid explicit and implicit `any`.
- Prefer `unknown` for unvalidated external data.
- Leverage TypeScript's type inference.
- Avoid unsafe type assertions.
- Do not silence compiler or linter errors without valid justification.
- Implement tests for new business rules.
- Add regression tests when fixing bugs.

## Security

- Never hardcode secrets in the source code.
- Keep `.env.example` up to date without sensitive values.
- Validate external data before using it.
- Verify permissions and team membership.
- Do not log payment receipts or sensitive personal information.

## Workflow

- Review the existing implementation before modifying it.
- Limit changes to the requested scope.
- Do not modify files unrelated to the task.
- Do not commit or push without authorization.
- Update documentation when relevant contracts, configurations, or decisions change.
- Summarize the changes and verifications performed.

## Documentation

- Architecture: `docs/architecture.md`
- Business rules: `docs/business-rules.md`
- Database: `docs/database.md`
