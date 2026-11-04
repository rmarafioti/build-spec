# Scaling

Rules for changing the system once it is live: how to add to the schema, the API and the flows without breaking production data, the frontend or outside consumers. Imported from the root `CLAUDE.md`. `docs/api-contract.md` and `backend/docs/` say what the system is; this file says how it is allowed to change.

## 0. Launched

<!-- LATER: once production launches: "Production launched on <date>." Until then, breaking changes may be made in place, with test rows dropped; from launch on, every rule below applies, and a breaking or data-changing change goes through expand → migrate → contract (Section 3). -->

## Who depends on what

Every change is judged against the consumers of the backend. They deploy at different times, so at any moment one of them may be running older code than the backend.

| Consumer            | Uses            | Deploys                     | Updated in lockstep?                                     |
| ------------------- | --------------- | --------------------------- | -------------------------------------------------------- |
| Frontend            | Every app route | Separately from the backend | Yes, but never at the exact same second                  |
| Production database | Every model     | Migrated on backend deploy  | Data is permanent; mistakes are not undone by a redeploy |

<!-- FILL: any outside consumer (a client website, a mobile app, a partner's integration), what it uses, how it deploys, and "No: treat as a public API". -->

## 1. Classify the change first

Before planning, state which kind of change it is. The kind decides the process.

- **Additive (safe):** a new table, a new nullable or defaulted column, a new endpoint, a new optional request field, a new field in a response. Old clients keep working without knowing about it.
- **Breaking:** removing or renaming a field, column, endpoint or enum value; making an optional field required; changing a type, a status code or an `error.message`; tightening a validation rule; changing what a response list contains or its order. Some deployed client stops working, or old data stops being valid.
- **Data-changing:** anything that rewrites existing rows (backfill, normalisation, splitting a column).

Breaking and data-changing changes are always split into additive steps (Section 3) and called out in the plan.

## 2. Schema rules

The ORM conventions in `backend/CLAUDE.md` still apply to new models. On top of that:

- **Migrations are append-only.** Never edit, reorder or delete a migration that has been applied anywhere, including a teammate's machine. Fix a mistake with a new migration.
- **One concern per migration**, named for what it does (`add_recipe_slug`). Commit the migration together with the schema change and the code that uses it.
- **Read the generated SQL before committing.** An ORM may write `DROP COLUMN` + `ADD COLUMN` for a rename. If the SQL drops anything, stop and use the expand → migrate → contract steps in Section 3.
- **New columns on existing tables are nullable or have a default.** A `NOT NULL` column with no default fails on a table that already has rows.
- **Every foreign key gets an index**, and so does every column a list endpoint filters or sorts on.
- **Never a hard delete of something a user made.** A resource gets a soft delete: an `active` flag, a `status`, or a nullable `deletedAt` that every route treats as not found. Child rows edited as a list (like a recipe's photos) may be deleted inside their parent's edit.
- **Enums: adding a value is safe; removing or renaming one is breaking.** Add new values only, and handle the new value everywhere the enum is checked before deploying.
- **New secrets follow one pattern:** generated, hashed or encrypted in one module, never selected outside the one place that needs them, and added to the "never select secrets" rule in `backend/CLAUDE.md`.
- **Ownership must still come from the session.** A new resource hangs off something the signed-in account owns. If it can't be traced back to the session, the design is wrong.

## 3. Breaking and data changes: expand → migrate → contract

Never ship a breaking schema or contract change in one deploy. Split it:

1. **Expand:** add the new column, field or endpoint alongside the old one. Code writes both and reads the old one. Deploy.
2. **Migrate:** backfill existing rows (a separate migration, or a one-off script that is idempotent and safe to re-run). Switch reads to the new one. Update the frontend. Deploy both.
3. **Contract:** once nothing reads the old one (frontend deployed, outside consumers confirmed), remove it in a later PR.

Example, renaming `recipe.header` to `recipe.headline`: add `headline`, write both, backfill `headline = header`, switch reads and the frontend, then drop `header` in a later release. A public API keeps returning `header` until every consumer has moved (Section 4).

## 4. API contract rules

- **The contract changes in one piece of work** with the code on both sides (split: in both repos, with a cross-repo handoff).
- **Additive by default.** New response fields are fine; clients ignore fields they don't know. New request fields are optional, or they belong to a new endpoint.
- **Deploy order for a contract change:** backend first (accepting both the old and the new shape), then frontend. `npm run release` releases them in that order. The backend never requires something the currently deployed frontend doesn't send.
- **A public API only grows.** Routes an outside consumer calls, and any webhook body the backend sends, only ever gain fields or new shapes the consumer may ignore. A breaking change goes to a new versioned path (`/api/public/v2/...`), and the old path keeps working until every consumer has moved. The app API stays unversioned: its only consumer is the frontend, which we deploy ourselves.
- **Error messages are contract.** A new situation gets a new row in "Error messages the frontend displays"; an existing message is never reworded without the frontend change in the same piece of work.
- **New routes go under the existing role routers** so they inherit the router guards. A new role or audience gets a new router with its guards set on the router, never per route.
- **Every new list endpoint is paginated from day one** (Section 6). Adding pagination to an existing endpoint later is a breaking change.

## 5. Adding a new feature: the template

1. **Spec first:** add the shapes, endpoints, validation rules and error messages to `docs/api-contract.md`, the behaviour to `backend/docs/endpoints.md`, and the schema to `backend/docs/setup.md`. Classify the change (Section 1).
2. **Schema:** model + migration following Section 2. Additive only.
3. **Validation:** a schema per resource, shared helpers reused.
4. **Routes:** in the right role router, with the ownership check (`404` for both not found and not yours).
5. **Writes:** multi-row writes in one transaction, with their audit event. Outbound calls (webhooks, emails) after commit, never awaited before responding.
6. **Public exposure:** decide explicitly which fields are public. Internal fields never reach a public route.
7. **Tests:** per Unit Tests in the root `CLAUDE.md`; every new status code and message gets a request test.
8. **Handoff and verification:** the frontend half, a manual UI test through the real frontend, and test rows deleted afterwards (Workflow Checklist).

## 6. Performance rules

- **Pagination:** list endpoints use cursor pagination on a time-ordered id (UUIDv7): `?limit=&cursor=`, response `{ data: [...], nextCursor }`, `nextCursor` is `null` on the last page. Default limit 50, max 100. A list bounded by the calendar rather than by use (one item per month) needs none.
- **Indexes match queries.** Any new `where` / `orderBy` on a growing table gets an index in the same migration. Use a composite index when filtering and sorting together.
- **No N+1 queries.** Load related rows in one query, never a query inside a loop.
- **Explicit `select` everywhere.** It also keeps payloads small as models gain columns.
- **Bounded child lists.** Every list a client can grow has a maximum in validation.
- **Connection pool:** pool size × number of instances stays under the database plan's connection limit. Check this before adding instances.

<!-- FILL: the thresholds that would change a decision, e.g. storage tiers, backup size, when to paginate an existing list. -->

## 7. Running more than one instance

Keep the backend stateless (a signed session cookie, nothing held in memory), so the host can run several instances:

- **No shared in-memory state:** no in-process caches, counters or sessions that other instances would need. Anything shared goes in the database (or, later, Redis).
- **Rate limits** with in-memory stores count per instance. That is acceptable with one instance; a shared store is needed before running several, or the limits multiply by the instance count.
- **Outbound calls are best-effort.** A fire-and-forget call in flight is lost if the instance restarts. When missed calls start to matter, move them to an outbox: a job row written in the same transaction as the change, sent by a worker with retries.
- **Cron jobs run on their own,** not inside the API instances, and are safe to re-run.
- **Migrations run once per deploy, not per instance,** as the host's pre-deploy step, before the new version takes traffic. If a migration fails, the deploy fails and the previous version keeps running. A development migration command is never run against staging or production.

## 8. Environments and deployment

- **New env vars** are added to `.env.example` (with a comment), to the startup config check if the server can't run without them (with a strength check if it is a secret), to the test setup if tests need a fixed value, and to the host before the code that reads them is deployed (`docs/deploy.md` → Environment variables).
- **Back up before destructive migrations:** take a backup by hand and confirm it exists before any migration that drops or rewrites data.
- **Staging before the first breaking change after launch:** an environment with its own database where migrations and contract changes are deployed and checked before production. Production deploys from the `production` branch either way, so a release is always deliberate (`npm run release`).
- **Rollback:** a code deploy can be rolled back; a migration cannot. That is why schema changes are additive and removals happen in a later release (`docs/deploy.md` → Rolling back).
- **Production data changes** only through the API, a reviewed migration or a reviewed one-off script, never by hand, except documented flips (an `active` flag) until an endpoint exists for them.

## 9. Docs, tests and review still gate everything

- Every rule in the `CLAUDE.md` files (ownership, anti-patterns, code style, Code Review, Unit Tests, Workflow Checklist) applies to new work unchanged.
- New work is tracked as numbered Features in the root `CLAUDE.md`, each one its own branch → plan → approval → build → verify → PR.
- A feature that changes these rules updates this file in the same PR.
- After a change to the contract, the schema or a flow, run the Documentation Sync once both sides have merged it.
