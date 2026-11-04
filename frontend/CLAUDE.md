# CLAUDE.md — Frontend

@docs/design.md

The frontend's own rules. The shared rules (workflow, Code Review, Unit Tests, the API Contract in `docs/api-contract.md`, or `docs/api.md` once split) are in the root `CLAUDE.md` and `docs/`; this file points to them rather than restating them, so a Documentation Sync only checks that the backend facts it states are still true.

## Tech stack

<!-- FILL: framework, styling, data fetching, auth (how sign-in works on this side), and testing: the runner, and how the network is mocked. -->

## Project Architecture

<!-- FILL: the frontend's folder tree with a one-line description each, kept true by Code Review → Checklist 6. -->

Folder conventions:

- **One fetch wrapper** sends every API request (with credentials and the CSRF header on writes) and turns the error envelope into an error the UI shows, `error.message` exactly as it arrives.
- **Route protection** redirects a signed-out visitor before a protected page renders; the backend's `401` is still the real gate.
- **Shared UI** (form fields, dialogs) in one folder, reused rather than copied.

## Rules

- **Validation mirrors the backend's** (`docs/api-contract.md` → Validation rules), so a form shows a message before it is sent; the backend still checks everything.
- **No user text rendered as HTML.** A renderer builds elements from the text and never sets raw HTML.
- **A page that renders user content or handles the session is never statically cached**, so its security policy and session stay per request.
- **Security headers and a Content Security Policy** on every page.

<!-- FILL: the UI rules: accessibility, responsiveness, loading and error states, copy style. -->

## Code Style

<!-- FILL: the formatter (the root .prettierrc), then what it can't settle: file shape, component naming, where state lives, how a form submits. -->
