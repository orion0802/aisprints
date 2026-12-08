Date created: December 7, 2026
Date last modified: December 8, 2026

# Register, Login, and Logout - Technical PRD

## Overview/Problem

Greenfield Quiz Maker will let multiple teachers collaborate on a shared bank of multiple-choice questions. That collaboration needs distinct teacher accounts, and the app has none today: there is no database, no user record, and no way to register, log in, or log out. This phase adds only that account layer. Creating and editing questions waits for a later sprint; this phase ends on a stub page those features will replace.

## Hypothesis

We believe that a simple register, login, and logout flow, backed by a hashed-password user record, will let more than one teacher use Quiz Maker as themselves so later sprints can attach a shared question bank to real accounts.

## Scope

### In Scope

- A Cloudflare D1 `users` table, created and changed only through a migration, applied locally.
- A user service in `src/lib/services/` with create, read-by-username, update, and delete.
- HTTP POST endpoints for register, login, and logout. Register and login call the user service. Logout does not read or write the database.
- Password handling that never stores or transmits the plaintext password. The browser hashes the password and the POST body carries that hash. The database stores that same hash.
- Pages for register and login, a logout action, and a stub multiple-choice-question page.
- After a successful register or login, the browser navigates to the question stub.
- Vitest unit tests for every phase, written first so they fail, then made to pass by the implementation. The runner is installed at the start of Phase 1, before any feature code.

### Out of Scope

- Multiple-choice question creation, editing, listing, or storage. The question route is a stub only.
- Social login (Google, GitHub, or any other provider).
- Access tokens, refresh tokens, JWTs, or any other token.
- Session management of any kind: no cookies, no server session store, no "remember me."
- Authorization checks that protect routes or later question APIs. Nothing in this phase proves a later request is from the user who just logged in.
- Password reset, email verification, and profile editing screens.
- Remote D1 migration apply, and any deploy.
- `@cloudflare/vitest-pool-workers`. Unit tests mock D1. Real local D1 is still checked with `npm run preview`, not by changing how the suite runs.

### Cut

- Server-side sessions and cookies — cut so this phase stays a minimal account layer. Logout therefore has no server state to destroy.
- A second server-side hash of the client hash — cut so the value stored in `password_hash` is exactly the hash the browser sent, and login compares those two values. See Technical Implementation Details.
- Update and delete HTTP endpoints — the user service exposes update and delete for later sprints, but this phase does not publish them. No screen edits or removes an account.
- A slow password KDF (Argon2 or bcrypt) — cut to avoid a new dependency and because the password is hashed in the browser before it is sent. Tradeoff is recorded under Risks.

## Technical Requirements

The app runs on Next.js 16 (App Router) and Cloudflare Workers via `@opennextjs/cloudflare` 1.20.2. D1 is configured. The Worker name in `wrangler.jsonc` is `marksquizmaker`, and the `DB` binding points at that database. No authentication library is installed, and this phase does not add one.

Project convention prefers Server Actions for form posts. These three operations are route handlers anyway, because the product decision is an HTTP POST that carries the password hash.

### Database Schema

Database name: `marksquizmaker`. Wrangler binding: `DB`.

SQLite types, as used by D1. `username` and `email` are each unique. They may contain the same string for one user; uniqueness is per column, not across columns. Login looks up `username` only. Email is contact data on the account, not a login key.

`password_hash` is the hex-encoded SHA-256 of the password, computed in the browser. It is not the plaintext password, and it is not hashed again on the server.

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_users_username ON users (username);
CREATE UNIQUE INDEX idx_users_email ON users (email);
```

`created_at` and `updated_at` are not part of the spoken field list. They are included so later sprints can tell when an account was created or changed. The user service sets `updated_at` on update.

Migration workflow, from the project D1 rules:

1. Create the database with `npx wrangler d1 create marksquizmaker`.
2. Add the returned `d1_databases` block to `wrangler.jsonc` with binding `DB`.
3. Create the migration with `npx wrangler d1 migrations create marksquizmaker create-users`.
4. Apply it locally with `npx wrangler d1 migrations apply marksquizmaker --local`.
5. Run `npm run cf-typegen` so `env.DB` is typed.

Do not run `migrations apply` with `--remote`.

### API Endpoints

All three routes live under `src/app/api/auth/`. Request bodies are validated with Zod before the user service is called. Responses never include `password_hash`.

Comparison of password hashes uses a constant-time equality check over the two hex strings. A failed login uses one message whether the username is missing or the hash does not match.

#### POST /api/auth/register

Creates one user. The body carries the browser-computed hash, not the plaintext password.

**Request Body:**

```json
{
  "firstName": "Ada",
  "lastName": "Lovelace",
  "username": "ada",
  "email": "ada@example.com",
  "passwordHash": "<64-char lowercase hex SHA-256>"
}
```

**Response:**

- Success (201): `{ "user": { "id", "firstName", "lastName", "username", "email" } }`
- Error (400): `{ "error": "Validation failed", "fields": { "<field>": "<message>" } }` when a field is missing, blank, or the hash is not 64 lowercase hex characters.
- Error (409): `{ "error": "Username already taken" }` or `{ "error": "Email already taken" }`.
- Error (500): `{ "error": "Unable to create account" }`

#### POST /api/auth/login

Loads the user by username and compares `passwordHash` to the stored `password_hash`.

**Request Body:**

```json
{
  "username": "ada",
  "passwordHash": "<64-char lowercase hex SHA-256>"
}
```

**Response:**

- Success (200): `{ "user": { "id", "firstName", "lastName", "username", "email" } }`
- Error (400): `{ "error": "Validation failed", "fields": { "<field>": "<message>" } }`
- Error (401): `{ "error": "Invalid username or password" }`
- Error (500): `{ "error": "Unable to log in" }`

#### POST /api/auth/logout

No request body. No database access. No cookie is written or cleared.

**Response:**

- Success (200): `{ "ok": true }`
- Error (500): `{ "error": "Unable to log out" }`

The client treats success as "go to `/login`." Because this phase stores no session, calling logout does not invalidate anything on the server. A later sprint that adds sessions replaces this behavior.

### User service

`src/lib/services/users.ts` is the only module that touches `env.DB`. Route handlers and UI components do not.

Queries use prepared statements and numbered placeholders (`?1`, `?2`). Reads use `all()` and take the first element of `results`, not `first()`.

| Method | Behavior |
|---|---|
| `createUser` | Inserts a row. Throws a typed conflict when `username` or `email` is already present. Returns the user without `password_hash`. |
| `getUserByUsername` | Returns the row including `password_hash` for the login comparison, or `null`. Only the login route may see the hash, and it must not put the hash on the response. |
| `updateUser` | Updates `first_name`, `last_name`, `username`, `email`, and `updated_at` for one id. Not called by this phase's endpoints. |
| `deleteUser` | Deletes one row by id. Not called by this phase's endpoints. |

The service receives `DB` from the caller. The route handler obtains it with `getCloudflareContext()` from `@opennextjs/cloudflare` and passes `env.DB` in. The service module is server-only and is never imported by a client component.

### User Interface Requirements

Login and register use the shadcn login and signup blocks. Each page is a centered column (`flex min-h-svh w-full items-center justify-center p-6 md:p-10`) with a `max-w-sm` wrapper. The forms are client components in `src/components/login-form.tsx` (`LoginForm`) and `src/components/signup-form.tsx` (`SignupForm`). The pages that render them are `src/app/login/page.tsx` and `src/app/register/page.tsx`. Register stays at `/register`; there is no `/signup` route.

Both forms are built from the existing shadcn/ui set: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `Field`, `FieldGroup`, `FieldLabel`, `FieldDescription`, `FieldError`, `Input`, and `Button`. `cn` comes from `@/lib/utils`. The blocks' Google buttons and the login block's "Forgot your password?" link are not part of this feature. Do not add them.

The forms hash the password in the browser with `crypto.subtle.digest('SHA-256', ...)` and POST the hex string. The plaintext password stays in component state and is never written to the request body, `localStorage`, or the console.

Hashing helper: `src/lib/password.ts`, with a function safe to import from a client component. It must not import the user service or D1.

Validation shared by the forms and the route handlers lives in `src/lib/validation/auth.ts` (Zod). The client checks the same rules before posting so errors can show next to fields; the route handler checks them again.

Field rules:

| Field | Rule |
|---|---|
| First name | Required, trimmed, 1–100 characters |
| Last name | Required, trimmed, 1–100 characters |
| Username | Required, trimmed, 3–50 characters, letters, digits, and underscores only |
| Email | Required, trimmed, must contain one `@` and a dot in the domain |
| Password | Required, 8–128 characters. Used only to compute the hash. A confirmation input must match before register submits. The confirmation is not sent. |
| Password hash | 64-character lowercase hex. This is what the endpoints accept. |

The user service still accepts a row whose username and email are the same string. The register schema cannot: a username allows only letters, digits, and underscores, and an email must contain one `@` and a dot in the domain. No single string passes both checks, so the form and `POST /api/auth/register` will not create that row. The acceptance criterion stays open. Do not loosen either rule to make the criterion pass.

#### Register (`/register`)

`SignupForm` is the signup card, with the account fields this feature requires instead of a single full-name input.

- Card title: "Create an account." Description: "Enter your information below to create your account."
- Fields, in order: first name, last name, username, email, password, confirm password. Email, password, and confirm password keep the block's helper text (contact use, at least 8 characters, and please confirm).
- Submit control: "Create Account." It hashes the password, POSTs `/api/auth/register`, and on 201 navigates to `/questions`.
- A confirmation that does not match shows "Passwords do not match." and does not call `fetch`.
- 409 and 400 responses render the returned message on the form. A 500 renders "Something went wrong. Please try again."
- Footer link: "Sign in" points at `/login`. There is no "Sign up with Google" button.

#### Login (`/login`)

`LoginForm` is the login card. The identifier is the username, not the email field from the original block.

- Card title: "Login to your account." Description: "Enter your username and password to continue."
- Fields: username, password. Submit control: "Login."
- Submit hashes the password, POSTs `/api/auth/login`, and on 200 navigates to `/questions`.
- 401 renders "Invalid username or password."
- Footer link: "Sign up" points at `/register`. There is no "Forgot your password?" link and no "Login with Google" button.

#### Logout

- A control on `/questions` labeled "Log out."
- It POSTs `/api/auth/logout` and, on 200, navigates to `/login`.
- It does not clear a cookie, because none was set.

#### Question stub (`/questions`)

- A heading and one sentence stating that the multiple-choice question bank will be built in the next sprint.
- The logout control above.
- No question data, no form, no link that implies questions can be saved.

#### Home (`/`)

- Replace the starter content with the Quiz Maker name and links to `/register` and `/login`. This is the entry point, not a new feature.

### Testing

Vitest is the project's unit-test runner. It is not installed yet. The first implementation step installs it and adds nothing else from the feature. Tests then lead each phase: write them, run `npm test`, confirm the new tests fail for the missing behavior, implement only enough to turn those tests green, and run `npm test` again.

A phase is complete only when both are true: that phase's tests are green, and the acceptance criteria for that phase are checked. A green suite does not replace a criterion that has no test. A checked criterion does not count while its test is still red.

Conventions from the project testing skill:

- Colocate tests with the subject: `src/lib/password.ts` is covered by `src/lib/password.test.ts`.
- Assert observable results: return values, thrown errors, response status, response JSON, and SQL passed to the mock. Do not assert that a private helper was called unless that call is the behavior under test.
- Cover the failure paths listed in this PRD, not only the happy path.
- Each test passes when run alone. Clear mocks in `beforeEach`.
- Do not write a test whose assertion cannot fail.
- Do not weaken or delete a failing test to make the suite green. If the test is wrong, change the test and say so. If the product behavior is wrong, change the implementation.
- Unit tests never open a network connection, a real D1 database, or `getCloudflareContext()`. Mock `@opennextjs/cloudflare` and pass a fake `DB`. Mock the user service from route tests so those tests stay about HTTP behavior.
- Server Components are not rendered with Testing Library. Test client forms and the question stub. Test data logic as plain functions.
- Component tests query by role and accessible name, and drive the form with `userEvent`.

Install, once, before the Phase 1 tests:

```bash
npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/user-event jsdom vite-tsconfig-paths
```

`zod` is still added separately, at the start of Phase 2, when the schema tests need it.

Root `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "jsdom",
    globals: true,
  },
});
```

Scripts: `"test": "vitest run"` and `"test:watch": "vitest"`. `vite-tsconfig-paths` is required so `@/` imports resolve. The React plugin and jsdom are required so Phase 4 can render the forms. `@testing-library/user-event` is how those tests type and submit.

## Implementation Phases

Each phase below starts with the tests that should fail, then the implementation that turns them green.

### Phase 1: Database - DONE

**Objective**: A local D1 database exists, and the `users` table is created through a migration.

**Tests first** (`migrations/create-users.test.ts`):

These read the repo files. They do not connect to D1. They fail while the migration and the binding are absent.

1. A migration file matching `*create-users.sql` exists and its SQL creates `users` with `id`, `first_name`, `last_name`, `username`, `email`, `password_hash`, `created_at`, and `updated_at`.
2. That SQL declares `id` as the primary key, and unique constraints on `username` and `email`.
3. `wrangler.jsonc` contains a `d1_databases` entry whose `binding` is `DB` and whose `database_name` is `marksquizmaker`.

Run `npm test` and confirm these three fail before creating the database. The expected red signal is a missing migration file or a missing binding, not an assertion that is hard-coded to pass.

**Tasks**:

1. Install Vitest and add `vitest.config.ts` plus the `test` scripts. Do this before the tests above, so `npm test` can run.
2. Add `migrations/create-users.test.ts` and confirm it is red.
3. Create the `marksquizmaker` D1 database and add the `DB` binding to `wrangler.jsonc`.
4. Add the `users` migration. Re-run `npm test` and confirm the file assertions are green.
5. Apply the migration locally only, then regenerate `cloudflare-env.d.ts` with `npm run cf-typegen`.

Applying the migration is outside Vitest. The green file tests do not prove the local database was migrated. Phase 1 is done only after `--local` apply succeeds as well.

**Deliverables**:

- Vitest runs with `npm test`.
- `wrangler.jsonc` contains the `d1_databases` binding `DB`.
- `migrations/` contains the create-users SQL.
- Local D1 has the `users` table.
- `migrations/create-users.test.ts` is green, after having been red.

### Phase 2: User service - DONE

**Objective**: Server code can create, read, update, and delete users without leaking the password hash to callers that should not see it.

**Tests first**:

Write these while `password.ts`, `auth.ts`, and `users.ts` are still missing, then run `npm test`. The expected red signal is that the modules cannot be imported, or that the assertions fail once a stub exists. Add `zod` just before the schema tests, since those tests import it.

`src/lib/password.test.ts`:

1. `sha256Hex("password")` resolves to `5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8`.
2. A different password produces a different 64-character lowercase hex digest.
3. Equal hex strings compare as equal, and strings that differ by one character compare as not equal.

`src/lib/validation/auth.test.ts`:

1. A valid register body parses. The parsed `passwordHash` is the hash above, and the result has no plaintext password field.
2. Register rejects a blank first or last name, a username shorter than 3 characters or containing a space, an email without `@`, a hash that is not 64 lowercase hex characters, and a missing field.
3. A valid login body parses. Login rejects the same kind of bad username and bad hash.

`src/lib/services/users.test.ts`, with a fake `DB` whose `prepare().bind().run()` and `prepare().bind().all()` are mocks. No real SQLite.

1. `createUser` inserts with numbered placeholders and returns `id`, `firstName`, `lastName`, `username`, and `email` only. The returned object has no `password_hash`. The bound password value is the hash the caller passed, unchanged.
2. A duplicate username throws a conflict that names the username. A duplicate email throws a conflict that names the email. The two errors are distinguishable.
3. `createUser` accepts a row whose username and email are the same string.
4. `getUserByUsername` returns the stored row, including `password_hash`, when the username exists, and returns `null` when it does not.
5. `updateUser` writes the new name, username, and email, and sets `updated_at`. It returns the updated user without `password_hash`.
6. `deleteUser` issues a delete bound to that id and reports that the row was removed. Deleting an id that does not exist reports that nothing was removed.

**Tasks**:

1. Add the failing tests and confirm they are red.
2. Add `zod`, then `src/lib/password.ts`, `src/lib/validation/auth.ts`, and `src/lib/services/users.ts`.
3. Re-run `npm test` and confirm the Phase 2 tests are green without dropping assertions.

**Deliverables**:

- User service module.
- Password helper and auth schemas.
- Colocated tests, green after a confirmed red run.

### Phase 3: Auth endpoints - DONE

**Objective**: Register, login, and logout respond as specified, using the user service for register and login.

**Tests first**:

Route tests import each `POST` handler and pass a `Request`. They mock `getCloudflareContext` and mock `@/lib/services/users`, so a failure here is about the HTTP contract, not SQL. Write them before the route files exist and confirm `npm test` is red.

`src/app/api/auth/register/route.test.ts`:

1. A valid body returns 201 and a user with no `password_hash`. `createUser` receives the hash unchanged.
2. An invalid body returns 400 `{ "error": "Validation failed", "fields" }` and does not call `createUser`.
3. A username conflict returns 409 `{ "error": "Username already taken" }`. An email conflict returns 409 `{ "error": "Email already taken" }`.
4. An unexpected service failure returns 500 `{ "error": "Unable to create account" }`.

`src/app/api/auth/login/route.test.ts`:

1. When the stored hash matches, the response is 200 and the JSON user has no `password_hash`.
2. An unknown username and a known username with a different hash both return 401 `{ "error": "Invalid username or password" }`. The two response bodies are equal.
3. An invalid body returns 400 and does not call `getUserByUsername`.
4. An unexpected service failure returns 500 `{ "error": "Unable to log in" }`.
5. The handler does not pass the submitted hash through `sha256Hex` before the comparison.

`src/app/api/auth/logout/route.test.ts`:

1. `POST` returns 200 `{ "ok": true }`.
2. The handler does not call `getCloudflareContext` or any user-service method.

**Tasks**:

1. Add the failing route tests and confirm they are red.
2. Implement the three route handlers.
3. Re-run `npm test` and confirm the Phase 3 tests are green.

**Deliverables**:

- Three route handlers under `src/app/api/auth/`.
- Register and login responses omit `password_hash`.
- Colocated route tests, green after a confirmed red run.

### Phase 4: Pages - DONE

**Objective**: A teacher can register, land on the question stub, log out, and log in again.

**Tests first**:

Render the client forms with Testing Library. Mock `fetch` and `next/navigation`. Assert on the request body and on visible text. Write the tests before the pages exist and confirm they are red. These tests do not replace the browser walkthrough: jsdom does not prove the Workers runtime or the real D1 insert.

`src/app/register/register-form.test.tsx`:

1. The form shows first name, last name, username, email, password, confirm password, and a submit control a teacher can find by role.
2. Submit with a confirm value that does not match the password does not call `fetch`, and the mismatch is visible.
3. A successful submit sends `POST /api/auth/register` with `passwordHash` set to the SHA-256 of the typed password. The JSON body has no `password` field. The page then navigates to `/questions`.
4. A 409 response shows the returned error and stays on the form. A 400 response shows the field message. A 500 response shows a generic failure message.

`src/app/login/login-form.test.tsx`:

1. Submit sends `POST /api/auth/login` with `username` and `passwordHash`, and without `password`. A 200 navigates to `/questions`.
2. A 401 shows "Invalid username or password."

`src/app/questions/questions-page.test.tsx`:

1. The page shows the stub sentence about the next sprint, and a button named "Log out."
2. It does not show a control for adding or saving a question.
3. Activating "Log out" sends `POST /api/auth/logout` and, on 200, navigates to `/login`.

`src/app/home-page.test.tsx`:

1. Home shows links to `/register` and `/login`.

**Tasks**:

1. Add the failing component tests and confirm they are red.
2. Build `/register` and `/login`.
3. Build the `/questions` stub with logout.
4. Point `/` at register and login.
5. Re-run `npm test` and confirm the Phase 4 tests are green.
6. Verify the flow in the browser against the local dev server, and verify the D1 path with `npm run preview` because `npm run dev` does not run the Workers runtime.

**Deliverables**:

- Working register, login, logout, and stub pages.
- Component tests, green after a confirmed red run.
- `npm test`, `npm run lint`, and `npm run build` results recorded in Current Status.

## Technical Implementation Details

### Key Files

- `wrangler.jsonc` — add the D1 binding `DB`. Do not put secrets here.
- `migrations/<timestamp>_create-users.sql` — the `users` table.
- `src/lib/services/users.ts` — the only module that queries `users`.
- `src/lib/password.ts` — SHA-256 hex digest and constant-time compare. Safe for client import.
- `src/lib/validation/auth.ts` — Zod schemas for register and login bodies.
- `src/app/api/auth/register/route.ts` — create account.
- `src/app/api/auth/login/route.ts` — compare hashes.
- `src/app/api/auth/logout/route.ts` — acknowledge logout.
- `src/components/signup-form.tsx` — register card. Client form posted to `/api/auth/register`.
- `src/components/login-form.tsx` — login card. Client form posted to `/api/auth/login`.
- `src/app/register/page.tsx` — centered page that renders `SignupForm`.
- `src/app/login/page.tsx` — centered page that renders `LoginForm`.
- `src/app/questions/page.tsx` — MCQ stub.
- `src/app/page.tsx` — links to register and login.
- `vitest.config.ts` — Vitest, jsdom, and the `@/` alias.
- `migrations/create-users.test.ts` — schema and binding contract.
- `src/lib/password.test.ts`, `src/lib/validation/auth.test.ts`, `src/lib/services/users.test.ts` — service-phase behavior.
- `src/app/api/auth/*/route.test.ts` — HTTP contract with the user service mocked.
- `src/app/register/register-form.test.tsx`, `src/app/login/login-form.test.tsx`, `src/app/questions/questions-page.test.tsx`, `src/app/home-page.test.tsx` — what the teacher can see and submit.

### Implementation Patterns

Client hash, then POST. The plaintext password is not part of the JSON body.

```typescript
const passwordHash = await sha256Hex(password);
const response = await fetch("/api/auth/register", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ firstName, lastName, username, email, passwordHash }),
});
```

The route handler checks the schema, then calls the service. It does not hash `passwordHash` again.

```typescript
const parsed = registerSchema.safeParse(await request.json());
if (!parsed.success) {
  return Response.json(
    { error: "Validation failed", fields: fieldErrors(parsed.error) },
    { status: 400 },
  );
}
const user = await createUser(db, parsed.data);
return Response.json({ user }, { status: 201 });
```

D1 writes use numbered placeholders.

```typescript
await db
  .prepare(
    `INSERT INTO users (first_name, last_name, username, email, password_hash)
     VALUES (?1, ?2, ?3, ?4, ?5)`,
  )
  .bind(firstName, lastName, username, email, passwordHash)
  .run();
```

### Important Notes

- Store the client hash as-is. Hashing it again on the server would make a successful login depend on a second hash the product decision removed.
- `getUserByUsername` is the one read that returns `password_hash`. Login uses it for the comparison and then drops the field before building the response.
- Logout is intentionally a no-op on the server. Do not add a cookie or a session row to make logout "do something."
- `npm run dev` will not exercise D1 the way production does. Verify register and login with `npm run preview`.
- Do not edit `cloudflare-env.d.ts` by hand.
- Do not deploy, and do not apply the migration with `--remote`.
- Add `zod` at the start of Phase 2. The Vitest packages listed under Dependencies are already approved. Ask before adding any other dependency, including `@cloudflare/vitest-pool-workers`.
- Start each phase by adding its tests and running `npm test` while they are red. Implement after that run. Do not mark the phase complete while those tests fail.

## Acceptance Criteria

- [x] A local D1 migration creates `users` with the columns and unique constraints in this PRD.
- [x] Registering with a new username and email returns 201 and a user object that has no `password_hash`.
- [x] The `users` row stores the 64-character hex hash and not the plaintext password.
- [x] Registering the same username again returns 409. Registering the same email again returns 409.
- [ ] A user whose username and email are the same string can register, as long as that string is unique in each column. Open: the service allows it, and the username and email rules together do not. See Field rules.
- [x] Login with the matching username and password returns 200 and navigates to `/questions`.
- [x] Login with a wrong password, or a username that does not exist, returns 401 with the same error message.
- [x] The register and login request bodies contain `passwordHash` and do not contain the plaintext password.
- [x] Logout returns 200 and navigates to `/login`, without setting a cookie.
- [x] `/questions` shows the stub copy and a logout control, and does not offer question editing.
- [x] Update and delete exist on the user service and have no HTTP route in this phase.
- [x] `npm run lint` and `npm run build` succeed.
- [x] `npm test` is green for the Phase 1 schema tests, the Phase 2 service tests, the Phase 3 route tests, and the Phase 4 component tests.
- [x] Each of those suites was run and observed failing before the implementation that made it pass.

## Success Metrics

| Metric | Target | How Measured |
|---|---|---|
| A second teacher can create a distinct account | Two users with different usernames can register | Two successful `POST /api/auth/register` calls, two `users` rows |
| Plaintext passwords stay out of storage and the request body | 0 rows and 0 request bodies containing the typed password | Inspect the local D1 row and the register/login fetch body during browser verification |
| Register and login reach the question stub | Both success paths land on `/questions` | Browser walkthrough of register, logout, and login |

## Dependencies

### External Dependencies

- Cloudflare D1 — SQLite database for `users`. Created with Wrangler and bound as `DB`. The user applied `0001_create-users.sql` to the remote database on December 8. Agents do not apply remote migrations and do not deploy.
- Web Crypto `crypto.subtle.digest` — SHA-256 in the browser. Built into the Workers runtime and modern browsers. No package.
- `esbuild` `^0.27.7` — direct devDependency. `@opennextjs/cloudflare` 1.20.2 imports it from the build CLI but lists it only as its own devDependency, so npm does not install it for this app. Do not upgrade the adapter to 1.20.20 to pick up that dependency: that release wants `next@>=16.4.5` and `wrangler@^4.148.0`.

### Internal Dependencies

- `@opennextjs/cloudflare` `getCloudflareContext()` — how route handlers obtain `env.DB`. Already installed.
- `src/lib/services/users.ts` — to be created. Sole database access for this feature.
- `zod` — installed. Used by the auth schemas and the route handlers. No other validation package.
- Vitest, installed at the start of Phase 1: `vitest`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, and `vite-tsconfig-paths`. All are dev dependencies. `@testing-library/jest-dom` is not installed; component tests use Vitest assertions. `npm test` is separate from `npm run deploy`, which only builds and deploys.

### Environment

- No new secret. Password hashing uses Web Crypto, not an application key.
- Local D1 state is created by `wrangler d1 migrations apply --local`. Nothing is added to `.dev.vars` for this feature.

## Risks and Mitigation

### Technical Risks

- **Risk**: The stored hash is the credential. Anyone who obtains `password_hash` can POST it to login without knowing the password. SHA-256 is also fast to guess offline if the database leaks.
- **Mitigation**: This phase accepts that limit. Do not log the hash, do not return it from any endpoint, and compare it in constant time. A later sprint can replace this with a slow KDF and a real session if the threat model changes.

- **Risk**: `npm run dev` runs on Node and hides Workers or D1 failures.
- **Mitigation**: Verify the register and login path with `npm run preview`.

- **Risk**: A double hash (client and server) makes every login fail against the stored value.
- **Mitigation**: The route handlers persist and compare the client hash directly. The user service does not call the hash function.

- **Risk**: Logout is mistaken for a secure end of session.
- **Mitigation**: The PRD states that no session exists. The question stub is not access-controlled. Do not describe logout as signing the user out of the server.

- **Risk**: A test is adjusted or skipped so the suite turns green without the behavior existing.
- **Mitigation**: Keep the failing assertion. Record the red run before implementation. A phase stays incomplete while its new tests fail.

- **Risk**: Mocked D1 tests are treated as proof that the local database migrated.
- **Mitigation**: Phase 1 still applies the migration with `--local`. Phase 4 still walks register and login with `npm run preview`.

### User Experience Risks

- **Risk**: A teacher who mistypes the password at registration cannot recover it. Password reset is out of scope.
- **Mitigation**: The register form requires a confirmation field before submit. The confirmation is not sent to the server.

- **Risk**: After login, `/questions` looks unfinished.
- **Mitigation**: The stub says the question bank is the next sprint, so the empty page is an expected stop, not a broken one.

## Troubleshooting Guide

- **Problem**: `npm run deploy` fails before upload with `Cannot find package 'esbuild'` from `@opennextjs/cloudflare/dist/cli/build/bundle-server.js`.
- **Cause**: Adapter 1.20.2 imports `esbuild` but does not declare it as a runtime dependency, so a normal install omits it.
- **Solution**: Depend on `esbuild` directly at `^0.27.7`. See Dependencies.

- **Problem**: `npm run deploy` fails during `next build` with `ENOTEMPTY: directory not empty, rmdir '.next/build'`.
- **Cause**: Next tries to remove a leftover `.next/build` directory that still contains `chunks`. This is not an application compile error.
- **Solution**: Stop `next dev` if it is running, delete `/Users/markwilhelm/Documents/personal_git/aisprints/.next`, and run the deploy again.

- **Problem**: A deploy log shows no test output.
- **Cause**: `npm run deploy` does not run Vitest.
- **Solution**: Run `npm test` separately.

## Notes for AI Agents

1. Read Overview/Problem and Hypothesis before writing code. This phase is accounts only.
2. Stay inside Scope. Do not add question-bank behavior, OAuth, tokens, cookies, or sessions.
3. The password in the database is the browser SHA-256 hex string. Do not hash it again. Do not store or POST the plaintext password.
4. Put SQL in `src/lib/services/users.ts` only. Use prepared statements with `?1`, `?2`, and read rows with `all()`.
5. Apply D1 migrations locally only. Do not deploy.
6. Vitest and `zod` are already installed. `esbuild` is a direct devDependency for the OpenNext build. Do not add a password-hashing package, `@testing-library/jest-dom`, or `@cloudflare/vitest-pool-workers`. Do not upgrade `@opennextjs/cloudflare` to pull `esbuild` in.
7. For each phase, write the tests listed in that phase, run `npm test`, and confirm they fail before writing the implementation. Then make them pass. Do not delete or loosen a test to get a green run.
8. Update the phase status markers, Technical Implementation Details, and acceptance checkboxes as work lands.
9. Record bugs you fix in Troubleshooting Guide.
10. Verify UI behavior in the browser. Verify D1 behavior with `npm run preview`. Unit tests do not substitute for that check.
11. Stop at the end of each phase for review. Do not commit, create a branch, or push until the user directs it. The feature branch is `feature/register-login-logout`. Add one commit and one push per completed phase on that branch. The user applies remote migrations and production deploys.

## Decisions

- **Branch**. All phases land on `feature/register-login-logout`. Phases 1–3 are pushed: `c6d7eaa` (local `users` table and Vitest), `19cc873` (user service, password helper, auth schemas, and the `esbuild` devDependency), and `d4a8e58` (register, login, and logout endpoints). Phase 4, the pages, is committed and pushed on this same branch.
- **Production database**. The user applied `migrations/0001_create-users.sql` to the remote `marksquizmaker` database on December 8. Agents do not run that apply again and do not run `npm run deploy`.
- **OpenNext build**. Keep `@opennextjs/cloudflare` at 1.20.2 and depend on `esbuild` `^0.27.7` directly.
- **Forms**. Use the shadcn login and signup cards. Login identifies the teacher by username. Register collects first name, last name, and username. Google sign-in and password reset stay out.
- **Same string for username and email**. Allowed in `createUser`. Rejected by the shared field rules, so the register form and route will not accept it. Leave that acceptance criterion unchecked.
- **Tests and deploy**. `npm test` is not part of `npm run deploy`. Component tests do not use `@testing-library/jest-dom`.

## Current Status

**Last Updated**: December 8, 2026
**Current Phase**: Phase 4 - Pages
**Status**: DONE, committed to `feature/register-login-logout`
**Next Steps**: Phase 4 is the last phase of this feature. Do not start a new feature until directed.

Phase 4 evidence:

- Red run, before the pages existed: login, register, and questions tests could not resolve their modules. The home test failed because the starter page had no Register or Log in links. The previous 26 tests stayed green.
- Green run after implementation: `npm test` — 11 files, 36 tests passed.
- `npm run lint` succeeded. `npm run build` succeeded. Routes include `/`, `/register`, `/login`, and `/questions`.
- Browser walkthrough on `npm run dev`: mismatched passwords stayed on `/register` and showed "Passwords do not match." A matching register for `ada_phase4` landed on `/questions`. Log out landed on `/login`. A wrong password showed "Invalid username or password" and stayed on `/login`. The matching password landed on `/questions`.
- Local D1 row for `ada_phase4` stores `password_hash` `5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8`, not the plaintext password.
- `npm run preview` on `http://localhost:8787` registered `preview_ada` with 201 and no `password_hash` in the response. Login with the same hash returned 200. A different hash returned 401. Registering that username again returned 409. The local row stores the same 64-character hash.
- The UI section now records the shadcn login and signup cards, including the username field, split first and last name, and the omission of Google and password reset.
- No migration was created and nothing was deployed.

Phase 3 evidence:

- Red run, before the route files existed: `src/app/api/auth/register/route.test.ts`, `login/route.test.ts`, and `logout/route.test.ts` failed to resolve `./route`. The previous 15 tests stayed green.
- Green run after implementation: `npm test` — 7 files, 26 tests passed.
- `npm run lint` succeeded. `npm run build` succeeded. The build lists `POST` routes `/api/auth/register`, `/api/auth/login`, and `/api/auth/logout`.
- No migration was created and nothing was deployed. These tests mock D1 and the user service, so they do not prove a real database insert.
