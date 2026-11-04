# Endpoints

The backend's behaviour per endpoint: the order of its checks, its transactions, its audit events and its outbound calls. Imported from `backend/CLAUDE.md`. What the frontend relies on (shapes, status codes, messages) is the API Contract, `docs/api-contract.md`; this file never restates it.

## Middleware Stack

<!-- FILL: the order the app applies its middleware, e.g.:
1. security headers
2. CORS with the exact origin, credentials on
3. JSON body parser with an explicit size limit, cookie parser
4. the CSRF header check on POST / PATCH / DELETE
5. the routers, each with its guards (auth, role)
6. a catch-all 404 in the JSON envelope
7. the single error handler
Then the per-router guards and the rate limits table (route, limit, keyed by). -->

## Session

<!-- FILL: the cookie's name, contents, expiry, flags per environment, and how it is revoked. -->

## Auth

<!-- FILL: login, logout and "me", step by step. Login: verify the credential, look up the account, one 401 for every failure, the audit event, set the cookie. -->

## <!-- FILL: one section per role -->

One subsection per route, headed `### What it does — METHOD /api/path`, with numbered steps in the order the code runs them, e.g.:

1. Validate with the resource's schema → `400` with `fields`.
2. Ownership check → `404` "[Resource] not found."
3. One transaction: the write and its audit event.
4. Return `201 { data: ... }`.
5. After commit, any outbound call, not awaited.

## Audit Log

<!-- FILL: the table of actions: action, written by, actor, target, metadata. Metadata never holds a secret or content. -->
