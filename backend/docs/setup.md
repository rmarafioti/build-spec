# Setup

The database: schema, ORM conventions, the test database, the crypto module and seeding. Imported from `backend/CLAUDE.md`.

## Schema

<!-- FILL: every table in DBML (dbdiagram.io), with each column's type, constraints and a comment where it isn't obvious, e.g.:

Table account {
  id         string   [primary key, default: uuid v7]
  email      string   [not null, unique]   // always stored lowercase
  role       role     [not null]
  active     bool     [not null, default: true]
  created_at datetime [not null, default: now()]
  updated_at datetime [not null]
}

Then the enums and the references. -->

### ORM conventions

<!-- FILL: the ORM's rules, e.g. for Prisma: models PascalCase singular mapped with @@map; every snake_case column a camelCase field with @map; every id a UUIDv7 (time-ordered, so ordering by id is ordering by creation); createdAt / updatedAt on every model; no onDelete: Cascade (nothing a user made is hard-deleted); one shared client instance. -->

### Test database

- The tests run against a separate database (`TEST_DATABASE_URL`), never the dev one.
- The test setup refuses to run unless the database name ends in `_test`, because the suite empties every table.
- A pretest step creates the test database if it doesn't exist and applies the migrations, so a new migration reaches it on the next run.
- Every test starts from empty tables and builds its own rows. Nothing is seeded.

## Crypto

<!-- FILL: what is generated, hashed and encrypted, by which function, with which algorithm and where each is stored, e.g. API keys as SHA-256 hashes, webhook secrets with AES-256-GCM. Which key must be backed up, and what is lost without it. -->

## File storage

<!-- FILL: if users upload files (photos, documents): where they are stored, how uploads are signed or proxied, size and type limits, the folder per owner, and the cleanup script that deletes files nothing references (docs/process.md → Storage and secrets); or delete this section. -->

## Seed

<!-- FILL: what the seed creates (only the admin, so the real create flows get tested through the UI), that it is safe to run twice, and that it refuses production without an explicit flag. -->
