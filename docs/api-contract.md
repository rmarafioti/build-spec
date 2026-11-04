# API Contract

The single agreement between the frontend and the backend. Imported from the root `CLAUDE.md`. The backend's behaviour per endpoint (the order of its checks, its transactions) is in `backend/docs/endpoints.md`; this file holds only what the frontend relies on. Any change to it is a contract change (`docs/scaling.md` §4). Split into two repos, each keeps a copy of the section below, kept identical by `npm run check:sync` (`docs/splitting.md`).

## API Contract

### Conventions

The defaults below suit a JSON API used by one frontend with a session cookie; keep, change or remove each one on purpose.

- Every route lives under `/api`.
- All request and response fields are camelCase. snake_case exists only inside the database (mapped by the ORM).
- Dates and times are ISO 8601 strings. A date with no time is `YYYY-MM-DD`.
- Success response: `{ "data": ... }`
- Error response: `{ "error": { "message": "...", "fields": { "fieldName": "message" } } }`. `fields` is only present on validation errors (400), so the form can show a message next to each field. Each key is the full path to the input, joined with dots: top-level fields use their own name (`email`), items in a list use their index (`steps.0.text`), and a list-level error such as too many items uses the list name (`steps`).
- Every `POST`, `PATCH` and `DELETE` must carry the header `X-CSRF-Protection: 1`, or the backend returns `403`. `GET` requests do not need it.
- Every request from the frontend is sent with `credentials: 'include'` (the session cookie), handled once in the frontend's fetch wrapper.
- Secrets (hashed keys, encrypted values) never appear in any response.

<!-- FILL: any other convention, e.g. pagination ({ data, nextCursor }, docs/scaling.md §6). -->

### Status codes

| Code | Meaning                                                                                   |
| ---- | ----------------------------------------------------------------------------------------- |
| 200  | OK                                                                                        |
| 201  | Created                                                                                   |
| 204  | OK, no body (logout, a delete)                                                            |
| 400  | Invalid input (validation failed)                                                         |
| 401  | Not signed in / session expired or invalid / not authorized to log in                     |
| 403  | Signed in but wrong role, or missing CSRF header                                          |
| 404  | Not found **or not yours**: the same answer either way, so ids can't be probed            |
| 409  | Conflict <!-- FILL: each case, e.g. duplicate email -->                                   |
| 413  | Request body over the size limit                                                          |
| 429  | Too many requests: over a rate limit                                                      |
| 500  | Server error: the message is always the generic "Something went wrong, please try again." |

### Shapes

```
<!-- FILL: every shape the API returns, one per line, e.g.:
Account        { id, name, email, role, createdAt }
RecipeSummary  { id, title, status, createdAt }
Recipe         { id, title, status, createdAt, updatedAt, steps: Step[] }
-->
```

Optional fields are `null` when empty. <!-- FILL: any other rule about shapes. -->

### Endpoints

| Method & path           | Who       | Request body     | Success                         |
| ----------------------- | --------- | ---------------- | ------------------------------- |
| `POST /api/auth/login`  | anyone    | `{ credential }` | `200 { role }` + sets cookie    |
| `POST /api/auth/logout` | anyone    | —                | `204`                           |
| `GET /api/auth/me`      | signed in | —                | `200 { id, name, email, role }` |
| `GET /api/health`       | anyone    | —                | `200 { ok: true }`              |

<!-- FILL: the auth rows above assume sign-in with a provider's token (`credential`, e.g. Google); change them to the project's sign-in. Then every other endpoint, grouped by role, e.g.:
| `POST /api/member/recipes` | member | `{ title, steps: [{ text }] }` | `201 Recipe` | -->

Notes:

<!-- FILL: one bullet per behaviour the frontend relies on that the table can't show, e.g. "PATCH /api/member/recipes/:id is a full submission of the edit form: every field is sent every time." -->

### Error messages the frontend displays

The frontend shows `error.message` exactly as it arrives, so the backend copies each message here word for word, and a reworded message is a contract change. No em dashes in user-facing text.

| Situation                                             | Code | `error.message`                                 |
| ----------------------------------------------------- | ---- | ----------------------------------------------- |
| Login: no account, inactive account, or invalid token | 401  | You are not authorized to log in.               |
| Any session route with no / expired / invalid cookie  | 401  | Your session expired, please sign in again.     |
| Wrong role                                            | 403  | You do not have access to this page.            |
| Missing CSRF header                                   | 403  | Request blocked.                                |
| Validation failed                                     | 400  | Please fix the highlighted fields. (+ `fields`) |
| A resource not found or not yours                     | 404  | [Resource] not found.                           |
| Request body over the size limit                      | 413  | Request body is too large.                      |
| Over a rate limit                                     | 429  | Too many requests. Please try again later.      |

<!-- FILL: every other situation, e.g. | Create account: email already exists | 409 | An account with this email already exists. | -->

### Validation rules (identical on frontend and backend)

- Every text field is trimmed first; a field that is blank after trimming counts as empty.
- `email`: required, valid email format, stored lowercase.

<!-- FILL: every field's rule: required or optional, max length, format, list limits, with the field message where it is fixed, e.g. "`title`: required, max 100." -->

---
