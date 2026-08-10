# Entity Builder (Firestore)

A metadata-driven ERP-style app: an admin defines Entities and Fields at
runtime — nothing about the domain is hard-coded in `app/` or `lib/`. Three
screens: **Entities** (define data models + CRUD their records), **Input**
(forms that write to those entities via structured, dropdown-configured
Effects — increment/decrement/validate, no free-text expressions), and
**Reports** (the transaction ledger, plus any entity's records, filtered and
saved under a name — reports are saved filters, not a separate report
builder). No seed script — everything, including the example Supplier/
Customer/Product/Money/Invoice setup, was created by hand through the
running app/API, the same way you would.

## Stack

Next.js 16 (App Router) · TypeScript strict · Firebase Admin SDK (Firestore)
· Zod (runtime-generated from field metadata) · shadcn/ui (Base UI
primitives) + Tailwind · TanStack Table · dnd-kit · decimal.js · bcryptjs +
jose (auth)

## Setup

### 1. Local dev — Firestore emulator (no Firebase account needed)

```bash
npm install
cp .env.example .env.local   # already points at the emulator by default
npm run emulator             # starts Firestore on :8080, UI on :4001
```

In another terminal:

```bash
npm run dev
```

Visit `http://localhost:3000` → redirects to `/login` → click **Create one**
to register. **The first account ever registered becomes admin**; everyone
after that is an operator (there's no user-management screen to change roles
yet).

> The emulator needs a working JRE. If `java -version` crashes on Windows,
> check for a working install under `C:\Program Files\Java\` and point
> `JAVA_HOME` at it (a corrupted `javapath` shim after a JDK update is a
> known cause).

### 2. Pointing at a real Firebase project

Remove `FIRESTORE_EMULATOR_HOST` from `.env.local` and set
`FIREBASE_SERVICE_ACCOUNT` instead — the full contents of a downloaded
service account key (Firebase Console → Project Settings → Service Accounts
→ Generate new private key) as a single-line JSON string.

## What's here

- **Entities** (`/entities`) — create data models, see record counts;
  Entity Detail has parameters with drag-reorder and an Add Parameter panel
  (type, required, unique, options, reference target, numeric scale,
  min/max, regex); Records Grid has inline edit, a filter bar (`+ Filter`,
  any field/operator combination the field type supports), search, CSV
  import/export, and "Save as report."
- **Input** (`/input`) — forms that write to an entity (optionally with a
  repeating line-items section bound to a child entity). A form's Effects
  tab defines what Save does: `increment`/`decrement` a target field
  (follow a reference field to find the record, take the amount from
  another field) or `validate` a condition — all dropdown-configured, no
  free-text expressions anywhere. Every increment/decrement automatically
  writes a row to the transaction ledger — there's no separate "post
  transaction" step to configure.
- **Reports** (`/reports`) — not a report builder. Filter the transaction
  ledger or any entity's records (same filter bar as Entities), then "Save
  as report" under a name; saved reports re-run their filter live against
  current data when opened.
- RBAC (admin/operator/viewer) enforced server-side in `lib/services/*`,
  not just hidden in the UI — the same checks run whether the request comes
  from a Server Action or the REST API under `/api/entities/...`,
  `/api/forms/...`, `/api/transactions`, `/api/reports/...`.
- Field-type registry reused as-is from the sibling Postgres project
  (`../erp`) — it's pure Zod/TypeScript with no database dependency.

### Worked example

Seeded by hand (not a script) to prove the above: **Supplier**, **Customer**,
**Product** (with stock), **Money** (a cash account) entities, and an
**Invoice** form (Customer + line items referencing Product) with three
effects — validate quantity > 0, decrement the sold Product's stock, and
increment the Money account's balance by the invoice total. Submitting one
real invoice (20 units of Cotton Fabric to Rahim Store) moved stock
200 → 180 and cash 50,000 → 67,000, and wrote two ledger rows — verified via
the REST API, not just code review.

## Firestore data model

Flat top-level collections rather than subcollections — `fields` and
`records` each carry an `entityId` field pointing back to their parent. This
was chosen over per-entity subcollections because it keeps cross-entity
queries (e.g. "does anything reference this record?") a single collection
query instead of a fan-out across N subcollections; the cost is that every
list/count query needs an explicit `where('entityId', '==', ...)`.

- `entities` — id, key, name, description, icon, isSystem, createdAt
- `fields` — id, entityId, key, label, dataType, required, isUnique,
  options, refEntityId, refDisplayFieldId, numericScale, min, max, regex,
  sortOrder, isSystem, deletedAt
- `records` — id, entityId, data (map), createdAt, updatedAt, createdBy,
  deletedAt
- `unique_lookups` — one doc per active unique field value, id
  `{entityId}__{fieldKey}__{value}`, used to enforce uniqueness (see below)
- `counters` — one doc per autonumber field, `{ value }`, incremented
  atomically inside a transaction
- `users` — id, email, passwordHash, name, role, createdAt
- `forms` — id, key, name, entityId, lineItemsEntityId,
  lineItemsRefFieldKey, status, version, createdAt
- `form_effects` — id, formId, sortOrder, effectType, targetEntityId,
  targetFieldId, selector (jsonb-shaped map: scope, followRefFieldKey,
  sourceFieldKey / fieldKey+operator+value+message)
- `transactions` — the ledger; see `lib/effects/run-form-effects.ts` for
  exactly what's written on each increment/decrement
- `reports` — id, name, sourceType, sourceEntityId, search, filters,
  createdBy, createdAt

## Where Firestore forced a different approach than the Postgres version

This project has a sibling (`../erp`) built the same way on Postgres. Where
this build genuinely had to do something different because Firestore isn't
SQL:

- **Uniqueness.** Postgres used a partial unique index. Firestore has no
  such thing, so a unique field value is enforced via a dedicated
  `unique_lookups` document, checked and written inside the same
  transaction as the record write (`lib/services/record-service.ts`).
  Soft-deleting a record releases its lookup docs so the value becomes
  reusable — verified: deleting a record and reusing its unique value
  in a new record succeeds.
- **Autonumber.** No `SEQUENCE`. A `counters/{fieldId}` document is
  incremented inside a Firestore transaction (`field-service.ts`,
  `nextAutonumberValue`). Like a real SQL sequence, a failed/rejected
  create still burns a number — verified during testing (a duplicate-value
  rejection left a gap in the next record's autonumber).
- **Row locking.** No `SELECT ... FOR UPDATE`. The Effects engine
  (`lib/effects/run-form-effects.ts`) does cross-record arithmetic — Firestore
  transactions handle this via optimistic retry (re-run the whole callback
  if a read document changed before commit) rather than locking. One extra
  wrinkle this forced: Firestore rejects more than one write to the same
  document inside a single transaction, so if two line items both adjust
  the same target record/field (e.g. two lines for the same product), their
  deltas have to be merged into a single update before the transaction
  commits, not applied as two separate writes.
- **Decimal/money precision.** Postgres stored these as `NUMERIC` strings
  for exact precision. Firestore has no arbitrary-precision decimal type —
  only float64 — so `lib/field-types/decimal.ts` and `money.ts` store a
  plain `number` instead of a string, which is also what lets Firestore do
  native range queries/sorting on those fields. The Effects engine does use
  `decimal.js` internally for each individual increment/decrement
  computation (so one invoice's math is exact), but the stored balance
  itself is still a float64 once written — fine for this app's numbers, not
  bank-grade precision across a very large number of postings.
- **Multi-field filtering.** Firestore allows range/inequality filters
  (`>`, `>=`, `<`, `<=`, `!=`) on only one field per query. `listRecords`
  applies the first range filter natively and falls back to in-memory
  filtering for anything beyond that — correct at this app's scale, wrong
  for a large collection.
- **Search.** No full-text search. `listRecords` does an in-memory
  substring match over the fetched page. Would need Algolia/Typesense (or
  a maintained lowercase-terms array field) to scale beyond that.
- **Record counts per entity.** No `GROUP BY` — the Entities page runs one
  `.count()` aggregation query per entity. Fine for a handful of entities,
  not for hundreds.

## Verification

Type-checked (`tsc --noEmit`), linted (`eslint`), and exercised end-to-end
against a running Firestore emulator — all through the real REST API against
the real emulator, not mocked:

- Entities/Fields/Records: required-field and unique-value rejection,
  autonumber assignment + lock-from-direct-edit + gap-on-failed-insert,
  uniqueness release on soft-delete, the type-change-on-populated-entity
  guard, field reordering, numeric range filtering, RBAC (operator blocked
  from entity creation but allowed record creation; viewer blocked from
  both).
- Forms/Effects: published the Invoice form and submitted a real invoice —
  confirmed Product stock and Money balance both moved by the right amounts
  and two transaction rows were written; submitted an invoice referencing a
  nonexistent product and confirmed the whole thing rolled back atomically
  (no orphan invoice, no stock/balance change); confirmed a viewer can't
  submit a form.
- Reports: filtered transactions by direction and saved it as a report;
  filtered Product records by a numeric range and saved that too; confirmed
  both saved reports re-run their filter correctly when opened.

## Project structure

```
db/                      Firestore Admin SDK connection, document types
lib/field-types/         One file per field type (ported from ../erp, DB-agnostic)
lib/schema/               Runtime Zod schema builder from field metadata
lib/services/             Entity/field/record/form/transaction/report/user logic (RBAC here)
lib/effects/              The Effects engine — atomic form submission via Firestore transactions
lib/auth/                 Session cookie, password hashing, role guards
app/(app)/entities/       Entities, Entity Detail, Records Grid
app/(app)/input/          Forms list + form builder (entity/line-items/effects config)
app/(app)/f/              Form Runtime — where a form actually gets filled out and saved
app/(app)/reports/        Saved reports list, live Transactions view, saved-report viewer
app/api/...               REST mirror of the services (entities, forms, transactions, reports)
app/actions/               Server Actions the UI calls directly
components/entities/      Entity/field UI
components/records/       Records grid, inline cell editor, create-record dialog
components/forms/         Form builder UI, effects UI, form runtime
components/reports/       Transactions view, delete-report button
components/shared/        FilterBar, SaveReportDialog — used by both Entities and Reports
```
