# Fallas FC API

Backend built with Hono, Bun, TypeScript, Drizzle ORM, and PostgreSQL.

## Architecture

Organize modules by business domain.

- `routes`: HTTP endpoint definitions.
- `schemas`: input and output validation.
- `services`: business logic.
- `repositories`: data access.
- `providers`: external integrations.
- `index.ts`: module public API.

Complex modules may use use cases, ports, and adapters.

## Conventions

- Do not implement business logic directly in routes.
- Do not access the database from routes.
- Use Zod to validate external inputs.
- Keep HTTP responses consistent.
- Centralize error handling.
- Preserve Hono RPC type inference.
- Avoid circular dependencies between modules.

## Database

- Drizzle is the schema source of truth.
- Every schema change must include its migration.
- Review generated SQL before applying it.
- Do not edit previously applied migrations.
- Do not use `drizzle-kit push` in production.
- Do not run destructive operations without authorization.
- Use transactions for related operations.
- Use `timestamptz` for timestamps.

## Payments

- Never trust client-calculated amounts.
- Calculate amounts in the backend.
- Avoid floating-point monetary operations.
- Ensure idempotency when recording payments.
- Prevent duplicate receipts.
- Record audit logs for financial changes.
- Keep manual validation available.
- AI extracts information.
- Business rules determine approval.

## Security

- Validate authentication and authorization.
- Enforce data isolation across teams.
- Keep receipts in private storage.
- Validate file size, format, and content.

## Testing

- Tests must be independent.
- Tests must not depend on execution order.
- Mock external providers in unit tests.
- Use a dedicated database for integration tests.
- Never run tests against production.

## Verification

- `bun lint`
- `bun test`
- `bun typecheck`
