# CLAUDE.md — Backend

@docs/endpoints.md
@docs/setup.md

The backend's own rules. The shared rules (workflow, Code Review, Unit Tests, the API Contract) are in the root `CLAUDE.md` and `docs/`. The defaults below come from a Node / Express / Prisma build; keep each one that fits, rewrite the rest for this stack, and delete what doesn't apply.

## Tech stack

<!-- FILL: framework, validation, ORM, database, auth library, session handling, outbound calls, error reporting, with a short why where it isn't obvious. -->

## Project Architecture

<!-- FILL: the backend's folder tree with a one-line description each, kept true by Code Review → Checklist 6. The conventions below are the defaults. -->

Folder conventions:

- **Route handlers only in `api/`,** one folder per role or audience, each router with its guards set on the router, never per route.
- **Shared code** in `lib/` (utilities), `middleware/`, `validation/` (one schema file per resource), `services/` (outbound calls), `errors/` (error classes and the single error handler).
- **Tests next to the file they test;** test-only support in `testing/` (Unit Tests in the root `CLAUDE.md`).
- **One entry point** that loads the environment, checks the config, and starts the app, kept apart from the app itself so tests can import the app without listening.

## Role Ownership Check Rule

Every read/write route derives the account from the session (`req.user`), never from client input, and verifies the requested resource belongs to it before proceeding. The shared checks are in one module. A failed check returns `404`, identical to "not found".

<!-- FILL: what "belongs to" means for each resource, e.g. "a recipe belongs to a member through its author_id and must not be deleted (deletedAt null)". -->

## Anti-Patterns to Avoid

- **Never log a secret** (API keys, webhook secrets, session tokens, provider secrets) or request headers. A plaintext key appears only in its one creation response.
- **Never trust frontend validation alone:** re-validate every field on every request with the schemas in `validation/`.
- **Never send the session token in a response body:** only in `Set-Cookie`.
- **CORS origin is never a wildcard when credentials are enabled.** The exact origin comes from an env var.
- **Never let an outbound call affect the user's request:** webhooks and emails run after the transaction commits, are not awaited before responding, and never throw into the route.
- **Never put secrets or content in the audit log:** ids and short facts only. A failed login's reason is logged but never returned.
- **Never select secrets by default:** secret columns are selected only in the one place that needs each.

<!-- FILL: any project-specific anti-pattern. -->

## Patterns and Preferences

- **The database's snake_case is mapped to camelCase** in the ORM, so nothing snake_case reaches a response.
- **Crypto and key generation in one module,** never inline.
- **Multi-row writes in one transaction,** with the change's audit event written inside it.
- **Never a hard delete** of something a user made (`docs/scaling.md` §2).
- **One error envelope:** routes throw; the single error handler turns every error into `{ error: { message, fields? } }` with the status codes in `docs/api-contract.md`.
- **Emails lowercase, URLs normalized** before comparing or saving.
- **Environment-specific values in env vars** (the CORS origin, the cookie domain), never in code.
- **Comments:** a header comment at the top of every file says what it is for; inline comments explain why, and are kept true.
- **Placeholder folders** hold a `.gitkeep`, deleted with the folder's first real file.

## Code Style

<!-- FILL: the formatter's settings (the root .prettierrc: singleQuote, semi, trailingComma all, printWidth 100), then what the formatter can't settle. The defaults: -->

- **File shape, top to bottom:** header comment → imports (packages first, then local modules) → module setup → `UPPER_SNAKE` constants → private helpers → routes (or the file's main function) → exports.
- **Route handler shape:** validate the input → existence / ownership check → the database call (a transaction for a multi-row write) → the response → any outbound call, not awaited. Each route has a one-line comment above it: `// METHOD /api/path — what it does.`
- **Node built-ins** with the `node:` prefix.
- **Functions:** declarations for middleware, helpers and lib functions; arrows only inline.
- **Naming:** middleware `requireX`; schemas `xSchema`; a helper that throws `assertX`; converters `toX` / `fromX`; lookups `findX`; the validated body `input`; a transaction client `tx`; booleans as questions (`hasId`). Use the vocabulary of `docs/api-contract.md`, not synonyms.
- **Input:** all request input through a schema and one `validate()`; never trim, lowercase or check a field by hand in a route.
- **Errors:** routes throw a `ServerError(status, message)`; they never send an error response themselves.
- **Queries:** an explicit `select` on any read whose result reaches a response.
- **Raw SQL** only where the ORM can't express the query, always parameterized, with a comment saying why.
- **Control flow:** early returns over nested `if`/`else`; no nested ternaries.
- **User-facing strings** copied word for word from `docs/api-contract.md`; no em dashes in them.

## Out of Scope (do not build)

<!-- FILL: what the first build deliberately leaves out, so no session builds it unasked. -->

## Ask the owner at build time

<!-- FILL: values Claude must ask for rather than guess, e.g. the seeded admin's email. -->
