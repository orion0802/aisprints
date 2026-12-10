Date created: December 10, 2026
Date last modified: December 10, 2026

# Multiple-Choice Question CRUD - Technical PRD

## Overview/Problem

Teachers can register and log in, but a quiz still needs questions they can keep. The first question-bank pass stored each question in one wide row with four fixed choices. That shape cannot grow or shrink, and it has nowhere to record that someone tried a question. This feature stores the question, its choices, and each try in three tables, and lets a teacher create, edit, preview, try, and delete questions from the page that used to be a stub.

## Hypothesis

We believe that a shared question, a separate list of two to six choices, and a recorded attempt will let teachers build and try multiple-choice questions without putting choices or results on the question row.

## Scope

### In Scope

- A local D1 migration that drops the wide `questions` table and creates `mcqs`, `mcq_choices`, and `mcq_attempts`.
- An MCQ service in `src/lib/services/mcqs.ts`. Route handlers and UI components do not query D1.
- HTTP routes to create, update, and delete an MCQ, and to record one attempt.
- Pages to list questions, create or edit one, preview it, and try it.
- shadcn/ui for the table, buttons, form fields, dropdown menu, dialog, card, and badge.
- Vitest tests for the migration contract, the schema, the service, the routes, and the client UI. New behavior starts with a failing test.

### Out of Scope

- Sessions, cookies, and route protection. Login still does not prove a later request is from that teacher.
- A teacher id on a question or an attempt. The bank stays shared.
- Listing or grading a history of attempts. One attempt is stored and the try page shows that single result.
- More than one correct choice.
- Agents deploying, or applying a remote migration, unless the user asks. The user deployed this feature and applied `0004` on the remote database.

### Cut

- Four choice columns on the question row — cut so the number of choices can change. Choices are rows in `mcq_choices`.
- A client-supplied `isCorrect` on an attempt — cut so the server copies correctness from the stored choice. The browser only sends the choice id.
- Reordering choices by drag and drop — cut. Position is the order of the choices on the form.

## Technical Requirements

The app runs on Next.js 16 (App Router) and Cloudflare Workers via `@opennextjs/cloudflare`. D1 is already bound as `DB` on the Worker `marksquizmaker`. Zod is already installed. This feature does not add a dependency.

List and preview read through the MCQ service from Server Components. Create, update, delete, and attempt are route handlers because the client forms post JSON. `npm run dev` does not prove the D1 path. Check that path with `npm run preview`.

### Database Schema

Database name: `marksquizmaker`. Wrangler binding: `DB`.

`mcqs` is the question. `mcq_choices` holds two to six answers for that question, in `position` order, with exactly one `is_correct = 1`. `mcq_attempts` stores the selected choice and whether that choice was correct at the time of the try. Deleting a question deletes its choices and attempts. Deleting a choice deletes attempts that point at it.

```sql
CREATE TABLE mcqs (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL,
  question TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE mcq_choices (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  mcq_id TEXT NOT NULL REFERENCES mcqs (id) ON DELETE CASCADE,
  choice_text TEXT NOT NULL,
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
  position INTEGER NOT NULL,
  UNIQUE (mcq_id, position)
);

CREATE UNIQUE INDEX idx_mcq_choices_one_correct
  ON mcq_choices (mcq_id)
  WHERE is_correct = 1;

CREATE TABLE mcq_attempts (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  mcq_id TEXT NOT NULL REFERENCES mcqs (id) ON DELETE CASCADE,
  choice_id TEXT NOT NULL REFERENCES mcq_choices (id) ON DELETE CASCADE,
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

Migration workflow:

1. Create the migration with `npx wrangler d1 migrations create marksquizmaker create-mcq-tables`.
2. Apply it locally with `npx wrangler d1 migrations apply marksquizmaker --local`.
3. Agents do not run `migrations apply` with `--remote` unless the user asks. The user applied the pending migrations, including `0004`, to the remote database and verified the deployed app.

The earlier `0002_create-questions.sql` migration stays in history. `0003_create-mcq-tables.sql` drops `questions` and creates the three tables. `0004_rename-mcq-description-to-question.sql` renames `mcqs.description` to `mcqs.question`. Do not edit `0002` or `0003` after they have been applied.

### API Endpoints

Routes live under `src/app/api/mcqs/`. Bodies are validated with Zod in `src/lib/validation/mcqs.ts` before the service is called. Pages that only read call the service directly and do not go through these routes.

Field rules for a question body:

| Field | Rule |
|---|---|
| Name | Required, trimmed, 1–200 characters |
| Question | Required, trimmed, 1–500 characters |
| Choices | 2 to 6 items |
| Choice text | Required, trimmed, 1–200 characters |
| Correct answer | Exactly one choice has `isCorrect: true` |

#### POST /api/mcqs

Creates one question and its choices.

**Request Body:**

```json
{
  "name": "Photosynthesis",
  "question": "How plants make food",
  "choices": [
    { "text": "Sunlight", "isCorrect": true },
    { "text": "Gravity", "isCorrect": false }
  ]
}
```

**Response:**

- Success (201): `{ "question": { "id", "name", "question", "createdAt", "updatedAt", "choices" } }`
- Error (400): `{ "error": "Validation failed", "fields": { "<field>": "<message>" } }`
- Error (500): `{ "error": "Unable to save question" }`

#### PUT /api/mcqs/[id]

Updates the name, question, and choices. A choice that includes its `id` is updated in place. A choice without an `id` is inserted. A previous choice omitted from the body is deleted. Positions are rewritten from the array order. `updated_at` is set on the question.

**Request Body:** the same object as create. Existing choices may include `id`.

**Response:**

- Success (200): `{ "question": { ... } }`
- Error (400): `{ "error": "Validation failed", "fields" }`
- Error (404): `{ "error": "Question not found" }`
- Error (500): `{ "error": "Unable to save question" }`

Sending a choice `id` that does not belong to this question is a failed update. The route returns 500. The service throws rather than attaching that choice to the question.

#### DELETE /api/mcqs/[id]

Deletes the question. Choices and attempts for it go with it.

**Response:**

- Success (200): `{ "ok": true }`
- Error (404): `{ "error": "Question not found" }`
- Error (500): `{ "error": "Unable to delete question" }`

#### POST /api/mcqs/[id]/attempts

Records one try. The body carries the selected choice id. The service loads that choice for this question and stores `is_correct` from the choice row.

**Request Body:**

```json
{
  "choiceId": "<choice id>"
}
```

**Response:**

- Success (201): `{ "attempt": { "id", "mcqId", "choiceId", "isCorrect", "createdAt" } }`
- Error (400): `{ "error": "Validation failed", "fields" }`
- Error (404): `{ "error": "Question not found" }` when the choice is missing or belongs to another question
- Error (500): `{ "error": "Unable to record attempt" }`

### User Interface Requirements

shadcn/ui components already in the repo: `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `field`, `input`, `table`, `textarea`. Use those. A link that should look like a button uses `buttonVariants` on a Next.js `Link`. Do not pass a `Link` to `Button`'s `render` prop: Base UI expects a native button there.

#### Question list (`/questions`)

- Server page loads summaries from `listMcqs` and renders the client `QuestionList`.
- Heading "Questions" and the sentence "Shared multiple-choice question bank."
- A "Create question" link to `/questions/new`, and the existing "Log out" button.
- shadcn table columns: Name, Question, Actions. An empty question shows an em dash. An empty bank shows "No questions yet."
- Actions is a ghost icon button of three vertical ellipses, labeled "Actions for {name}". The menu items are Edit (`/questions/{id}/edit`), Preview (`/questions/{id}`), Try (`/questions/{id}/try`), and Delete.
- Delete opens a confirmation dialog. Confirm sends `DELETE /api/mcqs/{id}` and refreshes the list.

#### Create (`/questions/new`) and edit (`/questions/{id}/edit`)

- Both render `QuestionForm`. Edit loads the question with `getMcq` and returns not found when the id is missing.
- Card title "New question" or "Edit question".
- Fields: name, question, then the choices. The form starts with two empty choices. "Add choice" appends one, up to six. "Remove" appears only when more than two choices are present.
- "Correct answer" is a radio group with one radio per choice.
- "Save" validates, then `POST /api/mcqs` or `PUT /api/mcqs/{id}`. Success navigates to `/questions`.
- "Cancel" navigates to `/questions` and does not call `fetch`.
- A missing correct answer shows "Choose one correct answer." A blank question shows "Enter a question." A blank choice shows "Enter a choice." A 500 shows "Something went wrong. Please try again."

#### Preview (`/questions/{id}`)

- Shows the name, the question, and every choice in position order.
- The correct choice is marked with a "Correct" badge.
- A "Back" link returns to `/questions`.

#### Try (`/questions/{id}/try`)

- Shows the name, the question, and the choice text. It does not show which choice is correct.
- "Submit answer" posts `{ choiceId }` to `POST /api/mcqs/{id}/attempts`.
- A correct attempt shows "Correct." An incorrect attempt shows "Incorrect."
- Submitting with no selection shows "Choose an answer." and does not call `fetch`.
- A "Back" link returns to `/questions`.

### Testing

Vitest is already installed. `npm test` runs `vitest run`.

For any new behavior in this feature:

1. Write the test named in the phase, or the new test the change needs.
2. Run `npm test` and confirm that test fails because the behavior is missing.
3. Implement only enough to make it pass.
4. Run `npm test` again.

Do not delete or weaken a failing test to get a green run. If the test is wrong, change the test and say so. If the behavior is wrong, change the implementation.

Conventions:

- Colocate tests with the subject.
- Assert status codes, JSON, SQL passed to the fake database, and text the teacher can see.
- Mock `getCloudflareContext` and the MCQ service in route tests. Service tests use a fake `DB`. No test opens a network connection or a real D1 database.
- Component tests use Testing Library and `userEvent`, and query by role and accessible name.
- Do not render a Server Component with Testing Library except by mocking the service and asserting the client child received the loaded data. Prefer testing the client component directly.

A green suite does not replace `npm run preview` for the D1 insert. A checked acceptance criterion still needs the test that covers it to be green.

## Implementation Phases

Each phase lists the tests first, then the implementation that turns them green.

### Phase 1: Database - COMPLETED

**Objective**: Local D1 has `mcqs`, `mcq_choices`, and `mcq_attempts`, and the wide `questions` table is gone.

**Tests first** (`migrations/create-mcqs.test.ts`):

These read the migration file. They do not connect to D1.

1. A migration file matching `*create-mcq-tables.sql` drops `questions` if it exists and creates `mcqs`, `mcq_choices`, and `mcq_attempts`.
2. `mcqs` has `name`, `description`, `created_at`, and `updated_at`. Choices reference `mcqs`. Attempts reference both `mcqs` and `mcq_choices` and store `is_correct`. A later migration renames `description` to `question`.

**Tasks**:

1. Add the failing file test and confirm `npm test` is red.
2. Add `migrations/0003_create-mcq-tables.sql`.
3. Re-run `npm test` until the file test is green.
4. Apply the migration locally only.

**Deliverables**:

- `migrations/0003_create-mcq-tables.sql`
- Local D1 migrated with `--local`
- `migrations/create-mcqs.test.ts` green

### Phase 2: MCQ service - COMPLETED

**Objective**: Server code can create, read, update, and delete questions and record an attempt without a route or a component touching SQL.

**Tests first**:

`src/lib/validation/mcqs.test.ts`:

1. A valid body with two choices and one correct answer parses.
2. Six choices parse. One choice, seven choices, and a body with zero correct answers do not.

`src/lib/services/mcqs.test.ts`, with a fake `DB`. No real SQLite.

1. `listMcqs` reads `mcqs` ordered by `created_at DESC` and returns summaries with no `choices` array.
2. `createMcq` inserts the question and each choice with numbered placeholders. Each choice insert is bound to that question id, a 0/1 `is_correct`, and a position starting at 1.
3. `updateMcq` writes the new name, sets `updated_at`, and rewrites choice positions. An unknown question id returns null. A choice id from another question throws.
4. `deleteMcq` deletes from `mcqs` by id and reports whether a row was removed.
5. `createAttempt` inserts into `mcq_attempts` and copies `is_correct` from the stored choice. A choice that is not on that question returns null.

**Tasks**:

1. Add the failing tests and confirm they are red.
2. Add `src/lib/validation/mcqs.ts` and `src/lib/services/mcqs.ts`.
3. Re-run `npm test` until those tests are green.

**Deliverables**:

- MCQ service module
- Zod schemas for a question body and an attempt body
- Colocated tests green after a confirmed red run

### Phase 3: Endpoints - COMPLETED

**Objective**: Create, update, delete, and attempt respond as specified, using the MCQ service.

**Tests first**:

Route tests import the handler, pass a `Request`, and mock the service.

`src/app/api/mcqs/route.test.ts`:

1. A valid body returns 201 and `createMcq` receives the parsed body.
2. Fewer than two choices returns 400 and does not call `createMcq`.
3. A service failure returns 500 `{ "error": "Unable to save question" }`.

`src/app/api/mcqs/[id]/route.test.ts`:

1. A valid update returns 200 and the question.
2. An unknown id returns 404 `{ "error": "Question not found" }`.
3. Delete returns 200 when a row was removed and 404 when it was not.

`src/app/api/mcqs/[id]/attempts/route.test.ts`:

1. `{ choiceId }` returns 201 and the attempt. The handler passes the question id and the choice id to `createAttempt`.
2. A blank choice id returns 400 and does not call `createAttempt`.
3. A missing choice returns 404 `{ "error": "Question not found" }`.

**Tasks**:

1. Add the failing route tests and confirm they are red.
2. Implement the three route modules.
3. Re-run `npm test` until those tests are green.

**Deliverables**:

- `POST /api/mcqs`, `PUT` and `DELETE /api/mcqs/[id]`, `POST /api/mcqs/[id]/attempts`
- Route tests green after a confirmed red run

### Phase 4: Pages - COMPLETED

**Objective**: A teacher can create a question with two to six choices, see it in the table, edit it, preview it, try it, and delete it.

**Tests first**:

`src/components/question-form.test.tsx`:

1. A new question shows two choice fields. "Add choice" makes a third.
2. Save sends `POST /api/mcqs` with the choices and exactly one `isCorrect: true`, then navigates to `/questions`.
3. Save with no correct answer shows "Choose one correct answer." and does not call `fetch`.
4. Cancel navigates to `/questions` and does not call `fetch`.

`src/components/question-list.test.tsx`:

1. The table shows the name and question, and "Create question" points at `/questions/new`.
2. An empty list shows "No questions yet."
3. The actions menu links to edit, preview, and try.
4. Delete confirms, sends `DELETE /api/mcqs/{id}`, and refreshes the list.
5. Log out still posts `/api/auth/logout` and navigates to `/login`.

`src/components/question-preview.test.tsx`:

1. The correct choice shows a "Correct" badge. Another choice does not.

`src/components/question-attempt.test.tsx`:

1. Choosing an answer and submitting posts `{ choiceId }` to `/api/mcqs/{id}/attempts` and shows "Incorrect." when the attempt is incorrect.

`src/app/questions/questions-page.test.tsx`:

1. The page loads questions through `listMcqs` and passes them to the list.

**Tasks**:

1. Add the failing component tests and confirm they are red.
2. Build the list, form, preview, and try UI with the shadcn components in this PRD.
3. Re-run `npm test` until those tests are green.
4. Walk create, try, and the list in the browser. Check the D1 write with `npm run preview` when the change touches SQL.

**Deliverables**:

- `/questions`, `/questions/new`, `/questions/{id}`, `/questions/{id}/edit`, `/questions/{id}/try`
- Component tests green after a confirmed red run
- `npm test`, `npm run lint`, and `npm run build` results recorded in Current Status

## Technical Implementation Details

### Key Files

- `migrations/0003_create-mcq-tables.sql` — drops `questions` and creates the three tables.
- `src/lib/validation/mcqs.ts` — Zod schemas and the public question and attempt types. Safe for a client component to import. It does not import D1.
- `src/lib/services/mcqs.ts` — the only module that queries `mcqs`, `mcq_choices`, and `mcq_attempts`.
- `src/app/api/mcqs/route.ts` — create.
- `src/app/api/mcqs/[id]/route.ts` — update and delete.
- `src/app/api/mcqs/[id]/attempts/route.ts` — record an attempt.
- `src/app/questions/page.tsx` — list, loaded on the server.
- `src/components/question-list.tsx` — table, actions menu, delete dialog, logout.
- `src/components/question-form.tsx` — create and edit form.
- `src/components/question-preview.tsx` — read-only question with the correct choice marked.
- `src/components/question-attempt.tsx` — try form. It receives choice id and text only.
- `src/app/questions/[id]/try/page.tsx` — loads the question on the server and passes the choices without `isCorrect`.

### Implementation Patterns

The route checks the schema, then calls the service.

```typescript
const parsed = mcqSchema.safeParse(payload);
if (!parsed.success) {
  return Response.json(
    { error: "Validation failed", fields: fieldErrors(parsed.error) },
    { status: 400 },
  );
}
const question = await createMcq(env.DB, parsed.data);
return Response.json({ question }, { status: 201 });
```

Choice inserts use numbered placeholders and store correctness as 0 or 1.

```typescript
db.prepare(
  `INSERT INTO mcq_choices (id, mcq_id, choice_text, is_correct, position)
   VALUES (?1, ?2, ?3, ?4, ?5)`,
).bind(choiceId, mcqId, choice.text, choice.isCorrect ? 1 : 0, index + 1);
```

An update clears `is_correct` and shifts `position` by 100 before writing the final positions, so the unique `(mcq_id, position)` constraint and the one-correct index are not violated mid-update.

### Important Notes

- The service generates 16-byte hex ids in code so a question and its choices can be inserted together with `db.batch`.
- Reads use `all()` and take `results[0]` when one row is expected. List uses `all()` on the prepared statement with no placeholders.
- The try page must not pass `isCorrect` into the client form. Preview is the view that shows the badge.
- The first two choice keys on a new form are stable strings. Do not call `crypto.randomUUID()` while rendering the initial choices. That mismatches the server HTML and the client render.
- Do not deploy, and do not apply the migration with `--remote`.
- Further changes start with a failing test. Do not mark a phase complete while its new tests fail.

## Acceptance Criteria

- [x] A local D1 migration creates `mcqs`, `mcq_choices`, and `mcq_attempts` and drops the wide `questions` table.
- [x] Creating a question with two choices and one correct answer returns 201 and stores one row in `mcqs` plus one row per choice.
- [x] A question with one choice, or seven choices, or zero correct answers, is rejected.
- [x] Six choices are accepted.
- [x] Updating a question changes the name, sets `updated_at`, and keeps choice ids that were sent back.
- [x] An attempt stores the selected choice id and the correctness copied from that choice.
- [x] The attempt request body does not include `isCorrect`.
- [x] `/questions` lists name and question and opens edit, preview, try, and delete from the actions menu.
- [x] Create and edit show Save and Cancel. Cancel does not save.
- [x] The form starts with two choices and can add choices up to six.
- [x] Preview marks the correct choice. Try does not reveal it before submit.
- [x] `npm test` is green for the migration test, the schema test, the service tests, the route tests, and the component tests.
- [ ] Each of those suites was run and observed failing before the implementation that made it pass. Open: the tests exist and pass, and a red run was not recorded before this PRD.
- [x] `npm run lint` succeeds.
- [x] `npm run build` succeeds and lists `/api/mcqs`, `/api/mcqs/[id]`, `/api/mcqs/[id]/attempts`, `/questions`, `/questions/new`, `/questions/[id]`, `/questions/[id]/edit`, and `/questions/[id]/try`.

## Success Metrics

| Metric | Target | How Measured |
|---|---|---|
| A teacher can save a question with a variable number of choices | One question with 2 choices and one with 3 to 6 choices can be stored | Two successful creates, then `mcq_choices` counts grouped by `mcq_id` |
| An attempt records the selected choice and its correctness | The stored `is_correct` matches the choice row, and the request body has no `is_correct` | Inspect the attempt row and the try-page fetch body |
| The list, form, preview, and try page agree on the same question | The name saved on the form is the name on the list, preview, and try page | Browser walkthrough of create, then open the row menu |

## Dependencies

### External Dependencies

- Cloudflare D1 — SQLite database for `mcqs`, `mcq_choices`, and `mcq_attempts`. The binding `DB` already exists. Agents apply new migrations locally only unless the user asks for the remote database.

### Internal Dependencies

- `@opennextjs/cloudflare` `getCloudflareContext()` — how server code obtains `env.DB`.
- `src/lib/services/mcqs.ts` — sole database access for this feature.
- `zod` — already installed. Used by the MCQ schemas and the route handlers.
- shadcn/ui components already in `src/components/ui/`. Do not add a component or an npm package without asking.
- Vitest, Testing Library, and `user-event` — already installed.

### Environment

- No new secret. Nothing is added to `.dev.vars` for this feature.

## Risks and Mitigation

### Technical Risks

- **Risk**: An update writes two choices at the same position, or two correct choices, and SQLite rejects the statement.
- **Mitigation**: The service clears correctness and moves positions out of the way before writing the final rows. The schema still has the unique position and the partial unique index.

- **Risk**: Editing choices deletes attempts that pointed at a removed choice, because the foreign key cascades.
- **Mitigation**: This phase accepts that. A choice removed from the form is deleted, and its attempts go with it. Say so if a later sprint needs attempt history to survive an edit.

- **Risk**: The try page ships the correct answer to the browser inside the server payload.
- **Mitigation**: The page passes id and text only. Do not pass the full choice object into `QuestionAttempt`.

- **Risk**: A test is adjusted so the suite turns green without the behavior existing.
- **Mitigation**: Keep the failing assertion. Record the red run before implementation. The open acceptance criterion stays open until that red run is on record for a change.

- **Risk**: `npm run dev` hides a D1 failure.
- **Mitigation**: Verify a create and an attempt with `npm run preview` when SQL changes.

### User Experience Risks

- **Risk**: A teacher deletes a question from the menu by accident.
- **Mitigation**: Delete asks for confirmation before the request is sent.

- **Risk**: The form looks finished when only one choice is filled in.
- **Mitigation**: Save stays on the page and shows the field error. The helper text says the form starts at two choices and stops at six.

## Troubleshooting Guide

- **Problem**: Creating or editing a question shows a console error that a button expected a native `<button>`.
- **Cause**: `Button` from shadcn was given a Next.js `Link` through `render` while `nativeButton` stayed true.
- **Solution**: Style the link with `buttonVariants` instead of rendering `Button` as a link.
- **Code Reference**: `src/components/question-list.tsx`

- **Problem**: The new-question page reports a hydration mismatch on the choice inputs.
- **Cause**: The initial choice keys were `crypto.randomUUID()`, so the server HTML and the client render differed.
- **Solution**: Use stable keys for the two choices created during render. Generate a random key only when the teacher clicks "Add choice".
- **Code Reference**: `src/components/question-form.tsx`

## Notes for AI Agents

1. Read Overview/Problem and Hypothesis before writing code. This feature is the question, its choices, and a single attempt.
2. Stay inside Scope. Do not add sessions, per-teacher ownership, attempt history, or a second correct choice.
3. Put SQL in `src/lib/services/mcqs.ts` only. Use prepared statements with `?1`, `?2`, and read rows with `all()`.
4. Copy attempt correctness from `mcq_choices`. Do not trust `isCorrect` from the browser.
5. Apply D1 migrations locally only. Do not deploy.
6. For each new behavior, write the test, run `npm test`, and confirm it fails before writing the implementation. Then make it pass. Do not delete or loosen a test to get a green run.
7. Update the phase status markers, Technical Implementation Details, and acceptance checkboxes as work lands.
8. Record bugs you fix in Troubleshooting Guide.
9. Verify UI behavior in the browser. Verify D1 behavior with `npm run preview`. Unit tests do not substitute for that check.
10. Do not commit, create a branch, or push until the user directs it.

## Decisions

- **Three tables.** `mcqs` is the question. `mcq_choices` is the answer list. `mcq_attempts` is one try. The wide `questions` table from `0002_create-questions.sql` is dropped by `0003`.
- **Question, not description.** `mcqs.question` is the prompt. `name` stays the short label. `0004` renames the original `description` column. The prompt is required and at most 500 characters.
- **Two to six choices, one correct.** The form starts at two. The schema rejects fewer than two, more than six, and any count of correct choices other than one.
- **Service then routes.** `src/lib/services/mcqs.ts` is the database boundary, same as `src/lib/services/users.ts` for accounts. Routes validate with Zod and call the service.
- **Try versus preview.** Preview shows the correct badge. Try records an attempt and only then says correct or incorrect.
- **Tests before code, going forward.** The open acceptance criterion records that the first implementation did not keep a red-run log. Later changes do.

## Current Status

**Last Updated**: December 10, 2026
**Current Phase**: Phase 4 - Pages
**Status**: COMPLETED and verified in production. One acceptance criterion stays open: the first implementation did not record a red test run.
**Next Steps**: This feature is done. Do not start a different feature until the user directs it. Any later change starts with a failing test.

Evidence:

- `npm test` — 22 files, 68 tests passed, after `description` was renamed to `question`. The rename tests were red first.
- `npm run lint` succeeded.
- `npm run build` succeeded. The route list includes the MCQ API routes and `/questions`, `/questions/new`, `/questions/[id]`, `/questions/[id]/edit`, and `/questions/[id]/try`.
- Browser walkthrough on `npm run dev`: a new question started with two choices, a third choice was added, and save landed on `/questions` with the name and question in the table. Try did not show the correct choice. Submitting a wrong choice showed "Incorrect."
- Local migrations `0003_create-mcq-tables.sql` and `0004_rename-mcq-description-to-question.sql` applied with `--local`. The user applied the pending remote migrations, including `0004`, and deployed.
- Production check on December 10, 2026: the user tested the deployed app and reported that it looks good.
- The red-before-green run for the first implementation was not recorded. That acceptance criterion stays open. The `question` rename did start from a failing test.
