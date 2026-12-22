# Production backend plan: company credit, meal pass and orders (FastAPI + PostgreSQL)

Status: **plan only, nothing implemented.** Prepared 22 Dec 2026 against the working tree, which includes the meal pass and the shared credit ledger.

This document covers:
- the architecture
- the database schema, with its tables, constraints and indexes
- transaction boundaries and lock order
- API endpoints
- frontend changes
- migrations and tests
- how to move from the browser demo ledger to the database without losing any meal-pass behaviour

Section 10 lists the decisions that need an owner before work starts.

---

## 1. What exists today, and what production must change

The demo (`packages/api`) behaves correctly inside one browser:
- **One credit ledger** (`foodhub.credit`) is shared by app orders, group orders and counter bills.
- **Check-and-charge runs in a lock** (`exclusive()`, using Web Locks).
- **One charge per order**, and requests are refused all-or-nothing when credit, pass and stock are checked together.
- **Release on cancel or void.**

The 22 tests in `tests/` pin these rules down, and they are the specification for the backend. The backend must give the same answers, enforced by the database across devices and servers.

The review found these gaps. Each is closed by a section below:

| # | Today | Where | Production rule | Section |
| --- | --- | --- | --- | --- |
| G1 | The API is told who is paying (`email`, `companyId`, `phone` in the request body). | `packages/api/src/index.js` `creditAccount()` | The server takes the customer from the session token, and the employee from the verified work-e-mail link. Request fields are ignored. | 4, 5 |
| G2 | Sign-up links a work e-mail **without a code** (`api.linkWorkEmail`), which gives that company's credit to anyone who types a colleague's e-mail. | `apps/customer/src/pages/Login.jsx:77`, `index.js:145-157` | Credit only after an OTP sent to the work inbox (the Profile flow already does this). The codeless link is removed in live mode. | 5, 7 |
| G3 | At the counter, credit and pass are found by phone number alone. Anyone who knows a colleague's number can spend their credit or pass meal. | `apps/staff/src/pages/Pos.jsx` lookup | The customer proves it's them with a rotating QR in the app, or a one-time code. **Decision D3.** | 5, 10 |
| G4 | Day, meal time, prices, total and `creditAmount` come from the browser. The device clock decides "today" (`todayKey()`). | Cart, Group, JoinGroup, Pos | The server prices the cart from the menu. It works out the business day and meal time from the slot (or from now, at the counter) in **Asia/Kolkata**. Client numbers are only "what I was shown": a mismatch returns `409 bill_changed` with the new quote. | 4, 5 |
| G5 | Joining a group charges credit under a made-up id `GRP-<code>-<phone>`. No cancel, drop or expiry path ever gives it back. Group state lives only in the host's browser (`fh.group`, sample members). | `index.js:220-225`, `Group.jsx`, `JoinGroup.jsx` | Groups and members are real rows. A member's credit is held against their membership, and reversed when they're dropped, leave, or the group is cancelled or expires. | 3.6, 4 |
| G6 | Releasing credit **deletes** ledger entries, so no history is kept. | `packages/api/src/live.js` `release()` | Append-only ledger: a cancellation adds a reversal row. Monthly company invoices and audits read the ledger. | 3.3 |
| G7 | The counter charges pass and credit, *then* creates the bill, as separate calls. It undoes the charges if a later step fails. | `Pos.jsx` `finish()` | One call, `POST /pos/bills`, in one database transaction. | 4, 5 |
| G8 | Offline counter bills are replayed with no idempotency key. Bill numbers come from a shared local counter. | `Pos.jsx` queue | Each bill carries a client UUID, so a replay is a no-op. Bill numbers come from the server or a per-device prefix. | 3.7, 4 |
| G9 | The admin toggle "Carry unused credit forward" exists, but no code enforces it. | `corp-shared.jsx:53`, `CompanyHome.jsx:31` | **Decision D1.** Recommended: hide the toggle until it's built. | 10 |
| G10 | A partial refund (admin "Refund") doesn't touch company credit or the pass. | `admin/src/sections/Orders.jsx` | **Decision D2.** | 10 |
| G11 | The HTTP client turns errors into `ApiError(message, httpStatus)`, so codes such as `credit_changed` are lost in live mode. | `index.js` `http()` | Errors carry `{code, message, quote}`, and the client keeps the code. | 5, 7 |
| G12 | A pass is switched on the moment it's "bought". | `api.buyPass` mock | A pass starts as `pending_payment` and is switched on only by the Razorpay webhook (already noted in the README). | 4 |
| G13 | The README's backend contract uses a `credit_use` table and **deletes** rows on cancel. | `README.md` "Company meal credit" | Replaced by this plan's append-only ledger. The README is updated when implementation starts. | 3.3 |

---

## 2. Architecture

```
 Customer PWA ─┐                          ┌─ PostgreSQL 15+ (single source of truth)
 Staff PWA ────┼── HTTPS (JSON) ── FastAPI ┤    money rules enforced by constraints + row locks
 Admin/HR ─────┘   WebSocket (board,       └─ Outbox worker ── Razorpay (orders, refunds)
                   order status)                       └────── WebSocket fan-out (LISTEN/NOTIFY)
```

- **Stack:**
  - Python 3.12, FastAPI, Pydantic v2
  - SQLAlchemy 2.0 (async) on asyncpg, Alembic for migrations
  - PostgreSQL 15+ with the `citext` and `btree_gist` extensions
  - No Redis is needed for correctness: locks and limits live in PostgreSQL.
- **Layers:**
  - `api/` routers: thin, authentication, validation.
  - `services/`: one function per command, each owning **one transaction**.
  - `domain/`: pure rules that mirror `packages/data` (pricing, meal times, credit check, pass cover, pause, renewal, refund).
  - `workers/`: outbox, expiry, reconciliation.
- **Money in paise.** Every amount is an `integer` number of paise in the database and the API. `packages/api` converts to rupees in one place, so the screens don't change.
- **Isolation.** READ COMMITTED, plus the following, all inside one transaction:
  - conditional updates (`... WHERE used + x <= limit`)
  - explicit row locks in a fixed order
  - unique and exclusion constraints as the last line of defence

  If the transaction fails with a deadlock (`40P01`) or a serialization failure (`40001`), it's retried up to twice. That is safe because every money command is idempotent.
- **No external calls inside a transaction.** Razorpay and WebSocket messages go out after commit, from an **outbox** table written in the same transaction. A crash never leaves a charge without its order, or an order without its charge.
- **Repository.** Recommended: `backend/` in this monorepo, deployed separately (Vercel keeps building only the frontend). This lets the JavaScript contract tests in `tests/` run against it in the same CI. **Decision D7.**

```
backend/
  app/main.py  config.py  db.py (session + transaction helper with retry)
  app/auth/        customer OTP, staff PIN + device, admin/HR OTP, tokens
  app/domain/      pricing.py windows.py credit.py passes.py groups.py   (pure, unit-tested)
  app/services/    orders.py pos.py groups.py passes.py cancel.py hr.py payments.py
  app/api/         customer.py pos.py admin.py hr.py webhooks.py ws.py
  app/workers/     outbox.py expiry.py reconcile.py
  migrations/      Alembic revisions (section 8)
  tests/           unit/ integration/ concurrency/ contract/
```

---

## 3. Database schema

Conventions:
- Status values are `text` with `CHECK` constraints rather than PostgreSQL enums, which are easier to migrate.
- Every table has `created_at timestamptz NOT NULL DEFAULT now()`. It's left out of the listings below.
- `uuid` keys use `gen_random_uuid()` (built into PostgreSQL 13+).
- Order numbers (`FH-2050`) and pass numbers (`MP-1004`) are shown to people. They're unique, but are not the keys other tables join on.

### 3.1 Identity, companies, meal times

```sql
CREATE TABLE customers (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE CHECK (phone ~ '^\+91[6-9][0-9]{9}$'),
  name  text NOT NULL DEFAULT ''
);

CREATE TABLE meal_windows (                      -- Breakfast, Lunch, Snacks, Dinner (admin "hours")
  id text PRIMARY KEY CHECK (id IN ('Breakfast','Lunch','Snacks','Dinner')),
  starts time NOT NULL, ends time NOT NULL, CHECK (starts < ends)
);

CREATE TABLE companies (
  id   text PRIMARY KEY,                         -- 'sgx', 'bp' … same ids as today
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  daily_credit_paise integer NOT NULL CHECK (daily_credit_paise BETWEEN 0 AND 50000),
  carry_forward boolean NOT NULL DEFAULT false,  -- D1; not used until decided
  version integer NOT NULL DEFAULT 1             -- bumped by every policy change (amount, windows, active)
);
CREATE TABLE company_domains (domain citext PRIMARY KEY, company_id text NOT NULL REFERENCES companies);
CREATE TABLE company_credit_windows (
  company_id text REFERENCES companies, meal_window text REFERENCES meal_windows,
  PRIMARY KEY (company_id, meal_window)
);

CREATE TABLE employees (                         -- HR's list; credit belongs to this row
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id text NOT NULL REFERENCES companies,
  work_email citext NOT NULL UNIQUE,
  name text NOT NULL, team text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','removed')),
  customer_id uuid UNIQUE REFERENCES customers,  -- the app account that proved the e-mail (OTP); one at a time
  verified_at timestamptz,
  CHECK ((customer_id IS NULL) = (verified_at IS NULL))
);
CREATE INDEX employees_company ON employees (company_id, status);
```

The allowance belongs to the **employee**, not to a phone, so a second phone never gets a second allowance. This keeps today's e-mail-keyed rule (`creditWho`). Verifying the same e-mail from a new phone moves the link, and the move is audited. A phone-only customer (`p:` keys today) has no credit in production: HR adds people by work e-mail only, as the admin portal already says.

Staff, devices and admin users (outline):
- `staff (id, name, role, pin_hash, active)`
- `devices (id, name, counter_prefix UNIQUE, registered_by, revoked_at)`: each counter tablet is registered once.
- `admin_users (email citext PK, name, role CHECK IN ('admin','manager','company'), company_id)`
- `sessions`: or stateless signed tokens with a short life plus a revocation list.

### 3.2 Menu and stock

```sql
CREATE TABLE dishes (
  id text PRIMARY KEY, name text NOT NULL, price_paise integer NOT NULL CHECK (price_paise > 0),
  station text NOT NULL, category text NOT NULL, veg boolean NOT NULL,
  daily_limit integer NOT NULL CHECK (daily_limit >= 0), live boolean NOT NULL DEFAULT true
);
CREATE TABLE dish_meal_windows (dish_id text REFERENCES dishes, meal_window text REFERENCES meal_windows, PRIMARY KEY (dish_id, meal_window));
CREATE TABLE dish_stock (
  dish_id text REFERENCES dishes, business_day date,
  sold integer NOT NULL DEFAULT 0 CHECK (sold >= 0),
  sold_out boolean NOT NULL DEFAULT false,       -- the kitchen's "mark sold out"
  PRIMARY KEY (dish_id, business_day)
);
```

### 3.3 Company credit: balance and ledger

```sql
-- The balance row: one per employee per business day. A charge is ONE conditional statement on it.
CREATE TABLE credit_daily (
  employee_id  uuid NOT NULL REFERENCES employees,
  business_day date NOT NULL,
  used_paise   integer NOT NULL DEFAULT 0 CHECK (used_paise >= 0),
  PRIMARY KEY (employee_id, business_day)
);

-- The ledger: append-only. Every charge and every reversal is a row; nothing is updated or deleted.
CREATE TABLE credit_transactions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('charge','reversal')),
  employee_id  uuid NOT NULL REFERENCES employees,
  company_id   text NOT NULL REFERENCES companies,       -- who is invoiced
  business_day date NOT NULL,
  meal_window  text NOT NULL REFERENCES meal_windows,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  order_id        uuid REFERENCES orders,                -- app, counter, group host
  group_member_id uuid REFERENCES group_members,         -- joining a group (held until placed or dropped)
  reverses_id  bigint REFERENCES credit_transactions,
  channel text NOT NULL CHECK (channel IN ('app','table_qr','group','counter','admin','system')),
  reason text,
  actor_type text NOT NULL, actor_id text,
  CHECK ((kind = 'charge') = (reverses_id IS NULL)),
  CHECK (num_nonnulls(order_id, group_member_id) = 1)
);
CREATE UNIQUE INDEX credit_one_charge_per_order  ON credit_transactions (order_id)        WHERE kind = 'charge' AND order_id IS NOT NULL;
CREATE UNIQUE INDEX credit_one_charge_per_member ON credit_transactions (group_member_id) WHERE kind = 'charge' AND group_member_id IS NOT NULL;
CREATE UNIQUE INDEX credit_one_reversal_per_charge ON credit_transactions (reverses_id)   WHERE kind = 'reversal';
CREATE INDEX credit_tx_employee_day ON credit_transactions (employee_id, business_day);
CREATE INDEX credit_tx_company_time ON credit_transactions (company_id, created_at);  -- monthly invoice, HR statement
```

Triggers:
- `BEFORE UPDATE OR DELETE` and `BEFORE TRUNCATE`: raise an error, because the ledger is append-only.
- `BEFORE INSERT` for `kind = 'reversal'`: the reversal must match its charge's employee, day and amount. Version 1 has full reversals only; see D2.

The invariant, checked every night by `reconcile.py`, is that for every row:

```
credit_daily.used_paise = Σ charges − Σ reversals (same employee and business day)
```

**Why both tables:**
- `credit_daily` is a single row to lock and compare against, which makes the limit check atomic.
- `credit_transactions` is the history that the employee, HR, the monthly invoice and audits read.

A reversal posted in January for a December charge shows up as a credit note on the January invoice, so an invoice already issued never changes.

### 3.4 Meal plans and passes

```sql
CREATE TABLE meal_plans (
  id text PRIMARY KEY, name text NOT NULL, price_paise integer NOT NULL CHECK (price_paise > 0),
  days integer NOT NULL CHECK (days BETWEEN 1 AND 92), active boolean NOT NULL DEFAULT true, blurb text, tag text
);
CREATE TABLE meal_plan_slots (
  plan_id text REFERENCES meal_plans, meal_window text REFERENCES meal_windows,
  meals integer NOT NULL CHECK (meals > 0), cap_paise integer NOT NULL CHECK (cap_paise > 0),
  PRIMARY KEY (plan_id, meal_window)
);
CREATE TABLE pass_rules (                        -- one row: pauseDays, refundUnused, renewDays
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  pause_days integer NOT NULL, refund_unused boolean NOT NULL, renew_days integer NOT NULL
);

CREATE TABLE meal_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_no text NOT NULL UNIQUE,                  -- 'MP-1004'
  customer_id uuid NOT NULL REFERENCES customers,
  plan_id text NOT NULL REFERENCES meal_plans,
  plan_name text NOT NULL, price_paise integer NOT NULL, days integer NOT NULL,  -- copy taken when bought
  start_day date NOT NULL,
  end_day   date NOT NULL,                       -- start_day + days − 1 + paused days, kept by the pause service
  status text NOT NULL CHECK (status IN ('pending_payment','active','payment_failed','cancelled')),
  pay_method text, activated_at timestamptz,
  cancelled_at timestamptz, cancelled_by text, refund_paise integer CHECK (refund_paise >= 0),
  CHECK (end_day >= start_day),
  -- No two live passes of one customer may overlap: renewals start the day after the running pass ends.
  EXCLUDE USING gist (customer_id WITH =, daterange(start_day, end_day, '[]') WITH &&)
    WHERE (status IN ('pending_payment','active'))
);
CREATE INDEX passes_customer ON meal_passes (customer_id, status);

CREATE TABLE meal_pass_slots (                   -- copy of the plan's slots, plus meals used
  pass_id uuid REFERENCES meal_passes, meal_window text REFERENCES meal_windows,
  meals integer NOT NULL CHECK (meals > 0), cap_paise integer NOT NULL CHECK (cap_paise > 0),
  used integer NOT NULL DEFAULT 0 CHECK (used BETWEEN 0 AND meals),
  PRIMARY KEY (pass_id, meal_window)
);
CREATE TABLE meal_pass_pauses (pass_id uuid REFERENCES meal_passes, day date, PRIMARY KEY (pass_id, day));

CREATE TABLE meal_pass_uses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_id uuid NOT NULL REFERENCES meal_passes,
  order_id uuid REFERENCES orders,
  legacy_ref text,                               -- only for passes imported from a pilot (section 9)
  business_day date NOT NULL, meal_window text NOT NULL REFERENCES meal_windows,
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  channel text NOT NULL CHECK (channel IN ('app','table_qr','group','counter','legacy')),
  reversed_at timestamptz, reversed_by text, reversal_reason text,
  CHECK (num_nonnulls(order_id, legacy_ref) = 1)
);
CREATE UNIQUE INDEX pass_one_meal_per_window_day ON meal_pass_uses (pass_id, business_day, meal_window) WHERE reversed_at IS NULL;
CREATE UNIQUE INDEX pass_one_use_per_order ON meal_pass_uses (order_id) WHERE order_id IS NOT NULL;
```

The pass rules move as follows:
- "One meal per meal time per day" becomes the partial unique index.
- "No more than the plan's meals" becomes `CHECK (used <= meals)` together with the conditional update.
- "Renewal starts after the running pass" becomes the exclusion constraint. This also refuses a pause that would push the running pass into the next one, which `pauseProblem()` already refuses in the app.

A trigger on `meal_pass_uses` allows only one change: setting the `reversed_*` columns from NULL. A pass meal is a count, not an amount, so marking it reversed keeps the full history without a second row.

### 3.5 Orders, payments, refunds

```sql
CREATE SEQUENCE app_order_no START 2050;         -- FH-2050 …
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no text NOT NULL UNIQUE,                 -- 'FH-2050' or counter 'C1-0120'
  channel text NOT NULL CHECK (channel IN ('app','table_qr','group','pos')),
  status  text NOT NULL CHECK (status IN ('awaiting_payment','new','cooking','ready','out','delivered','shelf','collected','served','cancelled')),
  customer_id uuid REFERENCES customers,         -- null for walk-in counter bills
  employee_id uuid REFERENCES employees,         -- whose credit paid (not group orders: see group_members)
  pass_id     uuid REFERENCES meal_passes,
  group_id    uuid UNIQUE REFERENCES group_orders,
  device_id uuid REFERENCES devices, staff_id uuid REFERENCES staff, client_bill_id uuid,
  mode text CHECK (mode IN ('desk','pickup','dine','counter')),
  place jsonb, slot_at timestamptz,
  business_day date NOT NULL, meal_window text REFERENCES meal_windows,
  subtotal_paise integer NOT NULL, discount_paise integer NOT NULL DEFAULT 0,
  tax_paise integer NOT NULL, fee_paise integer NOT NULL DEFAULT 0, total_paise integer NOT NULL,
  credit_paise integer NOT NULL DEFAULT 0, pass_paise integer NOT NULL DEFAULT 0, payer_paise integer NOT NULL,
  pickup_code text, allergy text, voucher_id uuid,
  expires_at timestamptz,                        -- awaiting_payment only
  version integer NOT NULL DEFAULT 1,
  CHECK (total_paise = subtotal_paise - discount_paise + tax_paise + fee_paise),
  CHECK (credit_paise >= 0 AND pass_paise >= 0 AND payer_paise >= 0),
  CHECK (credit_paise + pass_paise + payer_paise = total_paise),
  CHECK (channel = 'group' OR credit_paise = 0 OR employee_id IS NOT NULL),
  CHECK (pass_paise = 0 OR pass_id IS NOT NULL),
  CHECK ((status = 'awaiting_payment') = (expires_at IS NOT NULL)),
  UNIQUE (device_id, client_bill_id)             -- an offline counter bill replayed twice is one bill
);
CREATE INDEX orders_board    ON orders (business_day, status) WHERE status IN ('new','cooking','ready','out');
CREATE INDEX orders_customer ON orders (customer_id, created_at DESC);
CREATE INDEX orders_unpaid   ON orders (expires_at) WHERE status = 'awaiting_payment';

CREATE TABLE order_items (
  order_id uuid REFERENCES orders, line integer, dish_id text NOT NULL REFERENCES dishes,
  qty integer NOT NULL CHECK (qty > 0), unit_price_paise integer NOT NULL, options jsonb, note text,
  group_member_id uuid REFERENCES group_members,
  PRIMARY KEY (order_id, line)
);

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders, pass_id uuid REFERENCES meal_passes, group_member_id uuid REFERENCES group_members,
  method text NOT NULL CHECK (method IN ('razorpay','cash','card','upi_counter')),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  status text NOT NULL CHECK (status IN ('created','captured','failed','refunded','partially_refunded')),
  razorpay_order_id text UNIQUE, razorpay_payment_id text UNIQUE, captured_at timestamptz,
  CHECK (num_nonnulls(order_id, pass_id, group_member_id) >= 1)
);
CREATE TABLE refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments, amount_paise integer NOT NULL CHECK (amount_paise > 0),
  reason text NOT NULL, approved_by text,
  status text NOT NULL CHECK (status IN ('pending','processed','failed')), razorpay_refund_id text UNIQUE
);
```

The status history shown in the admin portal today is read from `audit_log`; there's no separate history column.

### 3.6 Group orders

```sql
CREATE TABLE group_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]{4,8}$'),   -- /g/<code>
  host_customer_id uuid NOT NULL REFERENCES customers,
  name text NOT NULL, place jsonb NOT NULL,
  business_day date NOT NULL, meal_window text NOT NULL REFERENCES meal_windows,
  slot_at timestamptz NOT NULL, cutoff_at timestamptz NOT NULL,
  split text NOT NULL CHECK (split IN ('each','host')),
  status text NOT NULL CHECK (status IN ('open','placed','cancelled','expired')),
  CHECK (cutoff_at < slot_at)
);
CREATE INDEX groups_open ON group_orders (cutoff_at) WHERE status = 'open';

CREATE TABLE group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES group_orders,
  customer_id uuid NOT NULL REFERENCES customers,
  employee_id uuid REFERENCES employees,
  is_host boolean NOT NULL DEFAULT false,
  share_paise integer NOT NULL CHECK (share_paise >= 0),
  credit_paise integer NOT NULL DEFAULT 0 CHECK (credit_paise >= 0),
  pay_status text NOT NULL CHECK (pay_status IN ('unpaid','paid','covered','refunded')),
  dropped_at timestamptz, dropped_reason text,
  UNIQUE (group_id, customer_id),
  CHECK (credit_paise <= share_paise)
);
CREATE UNIQUE INDEX one_host_per_group ON group_members (group_id) WHERE is_host;
CREATE TABLE group_member_items (member_id uuid REFERENCES group_members, line integer, dish_id text REFERENCES dishes,
  qty integer NOT NULL CHECK (qty > 0), options jsonb, note text, PRIMARY KEY (member_id, line));
```

Credit covers only the member's own share, as the app says today. It's **held at join**, as a `credit_transactions` charge against `group_member_id`, so the member sees the same number that will be charged (D4). A hold is reversed when:
- the member leaves or is dropped
- the host cancels the group
- the group expires unplaced

### 3.7 Idempotency, outbox, audit

```sql
CREATE TABLE idempotency_keys (
  scope text NOT NULL,                           -- 'customer:<uuid>' or 'device:<uuid>'
  key uuid NOT NULL,                             -- Idempotency-Key header, one per checkout attempt or bill
  endpoint text NOT NULL, request_hash bytea NOT NULL,
  status_code integer, response jsonb,
  PRIMARY KEY (scope, key)
);
CREATE INDEX idempotency_purge ON idempotency_keys (created_at);   -- delete after 48 h

CREATE TABLE outbox (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  topic text NOT NULL,                           -- 'board.changed', 'order.status', 'razorpay.refund', 'razorpay.order'
  payload jsonb NOT NULL, sent_at timestamptz, attempts integer NOT NULL DEFAULT 0, last_error text
);
CREATE INDEX outbox_pending ON outbox (id) WHERE sent_at IS NULL;

CREATE TABLE audit_log (                         -- append-only
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor_type text NOT NULL CHECK (actor_type IN ('customer','staff','admin','hr','system','webhook')),
  actor_id text, actor_name text,
  action text NOT NULL,                          -- 'credit.charge', 'credit.reverse', 'order.cancel', 'bill.void',
                                                 -- 'employee.pause', 'company.policy', 'pass.pause', 'pass.cancel' …
  entity_type text NOT NULL, entity_id text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',              -- amounts, before/after, reason, manager who approved
  request_id uuid, device_id uuid, ip inet
);
CREATE INDEX audit_entity ON audit_log (entity_type, entity_id, at);
CREATE INDEX audit_time   ON audit_log (at);     -- partition by month once it grows
```

Database roles:
- The application connects as `foodhub_app`, which has only `INSERT, SELECT` on `audit_log` and `credit_transactions`, and no `TRUNCATE` anywhere.
- Migrations run as a separate owner role. Together with the triggers, this makes "append-only" hold even if application code has a bug.

---

## 4. Transaction boundaries

Each command below is one database transaction. `409` responses carry a fresh quote (section 5).

**Global lock order.** Every command takes locks in this order, skipping what it doesn't need. Because the order is always the same, money commands can't deadlock one another:

> idempotency key → group_orders → orders (existing) → employees + companies (FOR SHARE) → credit_daily → meal_passes → dish_stock (by dish id)

### 4.1 Place an app or table-QR order: `POST /orders`

```
BEGIN
 1 claim (scope, Idempotency-Key): INSERT … ON CONFLICT DO NOTHING
     already done, same hash      → return the stored response (no new charge)
     already done, different hash → 422 idempotency_mismatch
 2 SELECT employee + company FOR SHARE OF e, c        -- HR pause or company switch-off waits for us, or we see it
 3 price the cart from dishes; business_day and meal_window from slot_at in Asia/Kolkata; apply voucher
   credit = min(left, total) if company active, employee active, window in company windows
   pass   = passCover(pass, day, window, total − credit)
   payer  = total − credit − pass
 4 compare with the client's expected {credit, pass, payer}: different → ROLLBACK, 409 bill_changed
 5 credit (if > 0):
     INSERT INTO credit_daily AS d (employee_id, business_day, used_paise)
       SELECT $e, $day, $amt WHERE $amt <= $limit
     ON CONFLICT (employee_id, business_day) DO UPDATE
       SET used_paise = d.used_paise + EXCLUDED.used_paise
       WHERE d.used_paise + EXCLUDED.used_paise <= $limit
     RETURNING used_paise                               -- no row → 409 credit_changed
 6 pass (if > 0): SELECT … FROM meal_passes WHERE id = $p FOR UPDATE
     check status, start/end, not paused that day, slot covers window
     UPDATE meal_pass_slots SET used = used + 1 WHERE pass_id=$p AND meal_window=$w AND used < meals  -- no row → 409 pass_changed
 7 stock, per dish in id order: conditional upsert on dish_stock (sold + qty <= daily_limit AND NOT sold_out)  -- no row → 409 sold_out
 8 INSERT orders (status = payer > 0 ? 'awaiting_payment' (expires_at = now()+15 min) : 'new'), order_items
 9 INSERT credit_transactions (charge, order_id), meal_pass_uses (order_id)   -- unique indexes backstop step 1
10 INSERT payments (razorpay, created) if payer > 0
11 INSERT audit_log rows; INSERT outbox ('board.changed' if status = 'new')
12 UPDATE idempotency_keys SET status_code, response
COMMIT
after commit: create the Razorpay order (store razorpay_order_id in a small second transaction) and return it
```

Credit and pass are taken while the order waits for payment, so the customer can't spend them twice during checkout:
- **Payment captured** (webhook, 4.4): the order becomes `new` and goes to the kitchen.
- **No payment within 15 minutes:** the expiry job cancels the order through 4.3, which gives credit, pass meal and stock back.

A fully covered order (payer = 0) goes straight to `new`.

### 4.2 Counter bill: `POST /pos/bills` (replaces `/passes/:id/use`, `/credit/use` and the POS `placeOrder`)

Same steps as 4.1, with these differences:
- The scope is `device:<id>`, and the key is the bill's `client_bill_id`.
- The customer comes from a short-lived `customer_ref` (D3), not a raw phone number.
- The day and meal time are taken from now.
- Payments (cash, card, UPI at the counter) are inserted as `captured`.
- Status is `cooking`, which is how the counter works today.
- The bill number comes from the device's prefix and sequence (`C1-0120`).

Offline bills (cash, card or UPI only; credit and pass need the network, as today) are replayed through the same endpoint with their `client_bill_id`. A replay returns the first result.

### 4.3 Cancel and void: `POST /orders/{id}/cancel`, `POST /admin/orders/{id}/cancel`, `POST /pos/bills/{id}/void`

```
BEGIN
 1 SELECT order FOR UPDATE (and its group_orders row first, for a group order)
 2 check the transition and who may do it:
     customer: awaiting_payment or new | manager/admin: new, cooking, delayed | counter void: manager approval token
 3 UPDATE orders SET status = 'cancelled', version = version + 1
 4 for each charge on the order without a reversal:
     INSERT credit_transactions (reversal, reverses_id, same amount)
     UPDATE credit_daily SET used_paise = used_paise − amt WHERE employee_id = … AND business_day = …
 5 pass: UPDATE meal_pass_uses SET reversed_at = now(), … WHERE order_id = … AND reversed_at IS NULL
         UPDATE meal_pass_slots SET used = used − 1 …
 6 stock: UPDATE dish_stock SET sold = sold − qty (by dish id)
 7 refunds: one 'pending' row per captured payment (customer-paid part); outbox 'razorpay.refund'
 8 audit_log (reason, approver), outbox 'board.changed' and 'order.status'
COMMIT
```

Cancelling the same order twice is a no-op, because step 2 sees `cancelled`. A credit reversal on an earlier day restores that day's balance. The employee can no longer use it, but the company's invoice is correct. This is what the demo does today.

### 4.4 Razorpay webhook: `POST /webhooks/razorpay`

1. Verify the signature.
2. Begin the transaction and lock the payment by `razorpay_payment_id`, which is unique, so a replayed webhook is a no-op.
3. Mark the payment `captured`, then do one of:
   - order `awaiting_payment` → `new`, plus a board event
   - pass `pending_payment` → `active`
   - group member → `paid`
4. If the order already expired and was cancelled, create a refund instead, because a late payment is never kept.
5. Write the audit row and commit.

### 4.5 Group orders

- **Join** (`POST /groups/{code}/join`), in one transaction:
  1. Claim the idempotency key.
  2. Lock the group (`FOR UPDATE`) and check it's `open` and before its cut-off.
  3. Upsert the member row and their items.
  4. Lock the employee and company (`FOR SHARE`).
  5. Do the conditional `credit_daily` update, and insert a `charge` against `group_member_id`.
  6. Write the audit row.
- **Leave** (`DELETE /groups/{code}/members/me`) and **host drops unpaid members**: lock the group, mark the member dropped, and reverse their charge.
- **Place** (`POST /groups/{code}/place`, host only), in one transaction:
  1. Lock the group.
  2. Drop unpaid members if the host chose to, reversing their credit.
  3. Take the host's own credit and pass for the host's share.
  4. Take stock for all items.
  5. Create one kitchen order (`channel = 'group'`, `group_id`) with items tagged by member, and link the member holds to it.
  6. Mark the group `placed`.
- **Cancel or expire:** the host cancels, or `expiry.py` finds an open group past its cut-off plus a grace period. Either way, lock the group, reverse every member's hold, and mark it `cancelled` or `expired`.

### 4.6 Passes

| Command | Transaction |
| --- | --- |
| Buy, `POST /me/passes` | Idempotency → check `canRenew` / `renewStart` / `nextPass` → INSERT pass `pending_payment` + slots (the exclusion constraint refuses an overlap) → payment `created` → commit. After commit, create the Razorpay order. The webhook switches the pass on. Unpaid after 30 min → `payment_failed`. |
| Pause or unpause, `PUT /me/passes/{id}/pause` | Lock the pass `FOR UPDATE` → `pauseProblem` rules (from tomorrow, inside the pass, not a used day, under the limit, no next pass) → insert or delete the pause row → `end_day = start_day + days − 1 + paused` → audit. Pass use locks the same row, so a pause and a use on the same day can't both win. |
| Cancel, `POST /me/passes/{id}/cancel` (customer or admin) | Lock the pass → `passRefund` (unused value, full refund if not started) → status `cancelled`, `refund_paise` → refund row and outbox → audit. |

### 4.7 HR and admin policy

These run in a transaction and take row locks:
- pause or resume an employee
- add or remove an employee
- change a company's amount, meal times or active flag

Every policy change bumps `companies.version` in the same transaction. Because charges hold the employee and company rows `FOR SHARE`, a pause can't land halfway through a charge: either the order was placed before the pause committed, or it's refused. The screen already says "Credit paused. It stops at their next order."

---

## 5. API

- **Authentication:**
  - Customer: bearer token from the phone OTP.
  - Staff: a registered device plus a staff PIN session.
  - Manager approval: a one-off token from `POST /staff/manager-check`, bound to one action and one bill.
  - Admin and HR: e-mail OTP, with the role checked on every route. HR users only see their own company.
- **Errors:** `{"detail": {"code": "credit_changed", "message": "Your meal credit changed: ₹40 left. Check the bill and try again.", "quote": {…}}}`. The codes (`credit_changed`, `pass_changed`, `sold_out`, `bill_changed`, `too_late`, `window_closed`, `idempotency_mismatch`, `not_allowed`, …) and messages stay the same as the mock's today, so the screens need no new wording.
- **Idempotency:** `Idempotency-Key: <uuid>` is required on every request that creates or charges anything.

| Method and path | Who | Replaces (today's client) | Notes |
| --- | --- | --- | --- |
| `POST /auth/otp`, `POST /auth/verify` | customer | same | |
| `POST /me/work-email`, `POST /me/work-email/verify` | customer | same | links the employee row (OTP to the inbox) |
| ~~`PUT /me/work-email`~~ | n/a | `linkWorkEmail` | **removed** (G2) |
| `GET /me/credit` | customer | reads `foodhub.credit` | company, daily amount, windows, `left_paise` today and tomorrow |
| `GET /me/credit/history?from&to` | customer | n/a | the employee's own ledger |
| `GET /menu` | all | same | prices, limits, left today |
| `POST /orders/quote` | customer | `totals()` (display) | server-computed bill, no writes |
| `POST /orders` | customer | `placeOrder` (app) | 4.1; body has the cart, slot, mode, place, `use_credit`, `pass_id`, `expected` |
| `GET /orders/{id}`, `GET /me/orders` | customer | `order`, `fh.orders` cache | |
| `POST /orders/{id}/cancel` | customer | `cancelOrder` | 4.3 |
| `POST /webhooks/razorpay` | Razorpay | n/a | 4.4 |
| `POST /groups`, `GET /groups/{code}` | customer | `fh.group` | create, view |
| `POST /groups/{code}/join` | customer | `placeOrder` (join) | 4.5; holds credit |
| `DELETE /groups/{code}/members/me` | member | n/a | leave; reverses the hold |
| `POST /groups/{code}/place`, `POST /groups/{code}/cancel` | host | `placeOrder` (group) | 4.5 |
| `GET /passes/plans`, `GET /me/passes` | customer | `passPlans`, `foodhub.passes` | |
| `POST /me/passes` | customer | `buyPass` | 4.6; returns the Razorpay order |
| `PUT /me/passes/{id}/pause`, `POST /me/passes/{id}/cancel` | customer | `pausePass`, `cancelPass` | 4.6 |
| `POST /staff/pin`, `POST /staff/manager-check` | staff | same | manager check returns an approval token |
| `POST /pos/lookup` | staff | POS phone lookup | takes a QR token or code (D3); returns name, company, credit left, pass cover and a `customer_ref` |
| `POST /pos/bills` | staff | `usePassAtCounter` + `useCreditAtCounter` + `placeOrder` (POS) | 4.2; one call |
| `POST /pos/bills/{id}/void` | staff + manager token | POS void + `releaseOrder` | 4.3 |
| `GET /board`, `WS /ws/board`, `WS /ws/orders/{id}` | staff, customer | `foodhub.board.v3`, `subscribeOrder` | fed by the outbox |
| `GET/PUT /admin/companies/{id}` | admin | `foodhub.admin.companies` | amount, windows, active (carry: D1) |
| `GET/POST/PATCH /hr/companies/{id}/employees` | HR, admin | `foodhub.admin.employees` | pause, resume, add, remove; CSV import and export |
| `GET /hr/companies/{id}/credit?month=` | HR, admin | n/a | statement from the ledger |
| `GET /hr/companies/{id}/invoices` | HR, admin | invoice screen (sample totals) | from the ledger, with reversals as credit notes |
| `POST /admin/orders/{id}/cancel`, `POST /admin/orders/{id}/refund` | manager, admin | Orders section | refund limit per role (D2) |
| `GET /admin/passes`, `POST /admin/passes/{id}/cancel` | manager, admin | Passes section | |
| `GET/PUT /admin/plans`, `PUT /admin/pass-rules` | admin | `foodhub.admin.plans`, `passRules` | edits apply to new passes only (passes keep a copy) |
| `GET /admin/audit?entity=&id=` | admin | `foodhub.admin` audit list | |
| `POST /test/reset` | **test environment only** | `resetDemo()` | loads the demo seed, for contract tests |

---

## 6. How meal pass and company credit work together (unchanged rules)

| Rule (today, in `packages/data`) | Production |
| --- | --- |
| Company credit first, then the pass on what's left, then the customer pays the rest | `domain/pricing.py`, step 3 of 4.1 and 4.2 |
| Credit: company active, employee not paused, company meal time, daily amount, never above the bill | step 2–5, the conditional update |
| Pass: one meal per meal time per day, up to the plan's cap, slot must be in the pass, not paused that day, inside start–end | step 6, partial unique index, `used <= meals` |
| Credit + pass in one order: both or neither | one transaction; any `409` rolls back both |
| Cancel or void gives both back, from whichever app | 4.3 |
| A pass keeps the plan as it was when bought | `meal_passes` and `meal_pass_slots` copies |
| Renewal opens N days before the end; starts after the running pass | `canRenew`/`renewStart` + exclusion constraint |
| Pause up to N days, extends the pass, not when the next pass is bought | 4.6 + exclusion constraint |
| Cancel refunds the value of unused meals; full refund if not started | `passRefund` in 4.6 |

---

## 7. Frontend changes

The screens keep their layout and wording. The change is where the numbers come from.

| File | Change |
| --- | --- |
| `packages/api/src/index.js` | `http()`:<br>• keeps `detail.code`, `detail.message` and `detail.quote` (G11)<br>• sends the bearer token and `Idempotency-Key`<br>• converts paise ↔ rupees in one place<br>New calls: `quote`, `myCredit`, `creditHistory`, `createPosBill`, `posLookup`, `voidBill`, groups (`createGroup`, `group`, `joinGroup`, `leaveGroup`, `placeGroup`, `cancelGroup`), admin and HR.<br>The mock implements every new call with today's rules, so both modes have the same API. In live mode, `email`, `companyId` and `phone` are no longer sent for credit. |
| `packages/api/src/live.js` | Becomes the **mock store** only. New domain hooks (`useMyCredit`, `useMyPasses`, `useBoard`, `useMyOrders`) return the same shapes as today's `useShared` values. In mock mode they read localStorage; in live mode they fetch and listen on the WebSocket. Screens switch hooks, not logic. |
| `apps/customer/src/store.jsx` | Credit and passes come from the domain hooks. `creditLeft(day)` and `totals()` stay, for instant display. The order list comes from `GET /me/orders`; the local cache is kept for offline viewing. |
| `apps/customer/src/pages/Cart.jsx` | Before paying, fetch `quote`, and send `expected` amounts. On `409 bill_changed`, show the new numbers (the toast exists today). Hand off to Razorpay Checkout when payer > 0, which replaces the simulated swipe. |
| `apps/customer/src/pages/Group.jsx`, `JoinGroup.jsx` | Use the real group endpoints. Remove the sample `GROUP_MEMBERS` in live mode. Joining shows the credit hold, and leaving gives it back. |
| `apps/customer/src/pages/Login.jsx` | No codeless work-e-mail link in live mode (G2). Collect the e-mail and verify it with a code, as in Profile. |
| `apps/customer/src/pages/Profile.jsx`, `Plans.jsx` | Credit history (optional). Plans: `buyPass` returns a Razorpay order, and the pass shows "Waiting for payment" until the webhook switches it on. |
| `apps/staff/src/pages/Pos.jsx` | `finish()` makes one `createPosBill` call with a payments array (credit, pass, rest). The lookup goes through `posLookup` (QR or code, D3). Offline queue items carry `client_bill_id`. Bill numbers come from the device prefix. The void sends the manager approval token. The local `releaseOrder` call goes away, because the server reverses everything. |
| `apps/staff/src/lib/session.jsx` | Device registration plus staff PIN session token. |
| `apps/admin/src/store.jsx` and sections | Companies, employees (pause and resume), plans, pass rules, passes, orders, refunds and audit go through the API instead of `foodhub.admin.*` keys. Hide "Carry unused credit forward" until D1 is built. Invoices read `GET /hr/companies/{id}/invoices`. |
| `packages/data` | The rules stay, for the mock and for instant display. The server is the authority. The contract tests (section 8) keep the JavaScript and Python rules in step. |
| `tests/` | The same suites run against the mock (`npm test`) and against a live test server, with `FOODHUB_API_URL` set and `POST /test/reset` called before each test. Small change: the API client reads its base URL from `process.env` in Node. |

---

## 8. Migrations and automated tests

### Alembic revisions

Migrations are forward-only in production; downgrades exist for local development only. Each revision is tested from an empty database and from the previous release's schema.

| Rev | Contents |
| --- | --- |
| 0001 | `citext`, `btree_gist`; roles `foodhub_app` / owner; `forbid_change()` trigger function |
| 0002 | customers, staff, devices, admin_users, sessions |
| 0003 | meal_windows, companies, company_domains, company_credit_windows, employees |
| 0004 | dishes, dish_meal_windows, dish_stock |
| 0005 | orders, order_items, payments, refunds, `app_order_no` sequence |
| 0006 | credit_daily, credit_transactions, their indexes and append-only/reversal triggers |
| 0007 | meal_plans, meal_plan_slots, pass_rules, meal_passes (exclusion constraint), slots, pauses, uses (+ trigger) |
| 0008 | group_orders, group_members, group_member_items |
| 0009 | idempotency_keys, outbox, audit_log, grants |
| 0010 | reference data: meal windows, pass rules (`pauseDays 5, refundUnused, renewDays 3`), the three plans, from `packages/data` |

Foreign keys that point forward are added in the revision that creates their target, with `ALTER TABLE … ADD CONSTRAINT`:
- `orders.pass_id` and `payments.pass_id` go in 0007.
- `orders.group_id`, `order_items.group_member_id`, `payments.group_member_id` and `credit_transactions.group_member_id` go in 0008.

Later changes follow expand → migrate → contract: add a nullable column, backfill it, then switch reads. CI runs `alembic upgrade head` followed by `alembic check`, which fails if the models and the schema have drifted apart.

### Tests (pytest, pytest-asyncio, httpx, real PostgreSQL in CI)

Tests run against a real PostgreSQL in Docker or testcontainers, never SQLite: partial indexes, exclusion constraints and lock behaviour differ there.

- **Unit, `domain/`:** pricing, business day and meal time in Asia/Kolkata (including 23:59 versus 00:00, and tomorrow's slot using tomorrow's allowance), credit check, pass cover, pause, renewal, refund. Ported from the JavaScript rule tests so both stay equal.
- **Integration:** every command in section 4, through the API.
  - Assert the response, the rows written, the audit rows and the outbox rows.
  - Assert that a refused request leaves **nothing** behind: no order, no charge, no pass use, no stock change.
- **Concurrency:** separate connections, two app worker processes, `asyncio.gather`. A test-only setting adds a pause between the check and the write, which proves the database is what stops the race, not luck.
  - 10 orders at once, same employee: exactly one charged.
  - App, counter, group join and group host at once: the sum never exceeds the limit.
  - The same pass from app and counter at once: one meal.
  - The last plate of a dish ordered from two places: one order.
  - HR pause committed during a charge: the charge is either before the pause or refused.
  - Cancel racing with a webhook: final state is consistent, and a late payment is refunded.
  - Two pass purchases at once: the exclusion constraint keeps one.
  - A pause racing a use on the same day: one wins.
- **Idempotency:**
  - The same key twice, one after the other and at once: one order, the same response.
  - The same key with a different body: `422`.
  - An offline counter bill replayed: one bill.
  - A Razorpay webhook replayed: one capture.
- **Database guards:**
  - `UPDATE` or `DELETE` on `credit_transactions` or `audit_log` fails, and the app role can't do it.
  - The `CHECK` constraints reject inconsistent totals.
- **Jobs:** payment expiry, group expiry, pass `payment_failed`, and the outbox retries after a Razorpay error.
- **Reconciliation:** after a random mix of charges, cancels and voids across channels:
  - `credit_daily` equals the ledger.
  - `meal_pass_slots.used` equals the number of active uses.
- **Contract:** `tests/credit.test.mjs` and `tests/passes.test.mjs` (22 cases today), run unchanged against the live test server.
- **Before go-live:** a load test of the lunch peak (e.g. 400 orders in 30 minutes plus counter bills) with k6 or Locust. Watch the 409 rate, p95 latency and lock waits.

---

## 9. Moving from the browser demo ledger to the database

**Starting point:**
- Today's ledger and passes live in each browser's localStorage. They're **sample data**: no real payment created them, and each browser has its own copy. There's no real credit history to carry over.
- What must carry over is **configuration** and **behaviour**: companies, domains, employees, meal times, plans and pass rules, plus every meal-pass and credit rule above.

**Principles:**
1. **Behaviour is migrated by tests, not by copying data.** The 22 JavaScript tests and the 27-step browser run are the acceptance gate at every step below.
2. **Mock mode stays** for demos, local development and `npm test`. Live mode is switched on by `VITE_API_URL`, as today.
3. **The money slice switches as one unit:** orders, counter bills, credit, passes, groups, cancel and void. Splitting it would put half a transaction in the browser and half in the database.

| Step | What | Done when |
| --- | --- | --- |
| M0 | Turn this plan into `docs/backend/openapi.yaml` and review it. Settle D1–D8. | Contract agreed |
| M1 | **Frontend first, against the mock** (no backend yet):<br>• error codes and paise boundary<br>• `Idempotency-Key`<br>• `quote`<br>• `createPosBill`: the mock does pass + credit + bill in one `exclusive()` block, which ends the two-step counter flow<br>• group endpoints in the mock (fixes G5 in the demo too)<br>• domain hooks<br>• codeless link removed in live mode | `npm test` green (tests updated for the new calls), browser run 27/27, meal pass unchanged |
| M2 | Backend skeleton: revisions 0001–0004, authentication, menu and settings reads, `/test/reset` | Auth and menu work against a test database |
| M3 | Money core: revisions 0005–0009; sections 4.1–4.3 and 4.6 (without payments); audit; outbox; WebSocket | All pytest suites green; the JavaScript contract tests green **against the live test server** |
| M4 | Razorpay: orders, webhook, refunds, expiry jobs; pass `pending_payment` → `active` | Razorpay test-mode end to end; webhook replay tests green |
| M5 | Groups (4.5) | Group tests green; hold, drop and expiry give credit back |
| M6 | Admin and HR: companies, employees, plans, passes, refunds, audit, invoices from the ledger | Admin screens on the API; HR statement totals match the ledger |
| M7 | **Data load**, by idempotent scripts that can be re-run:<br>• companies and domains from the admin portal configuration<br>• employees from HR's CSV (the Employees screen already exports `name, email, team, credit`)<br>• meal times from Settings<br>• plans and pass rules from the Passes section<br>• menu<br>Credit ledger: **nothing imported**, because it's demo data. | Row counts and spot checks signed off by the cafeteria admin |
| M8 | **Staging pilot** with one company and one counter, on real phones. Shadow check: the app logs whenever its own `totals()` differs from the server quote. A difference means a rule has drifted, and it must be zero before go-live. If passes were sold during the pilot, `import_legacy_passes.py` brings them over. It reads a JSON export of `foodhub.passes` and keeps: the plan copy, start date, paused days, used meals as `meal_pass_uses` with `legacy_ref`, and status. | Two weeks without a reconciliation difference or an unexplained 409 |
| M9 | **Cutover:**<br>• Production build with `VITE_API_URL` set.<br>• On first live start, the apps delete the demo money keys (`foodhub.credit`, `foodhub.passes`, `foodhub.board.v3`, `foodhub.sold`, `fh.orders`, `foodhub.pos.*`). Preferences stay (`fh.lang`, `fh.diet`, `fh.notify`).<br>• The README credit section is updated to point here (G13). | Go-live checklist below |

**Rollback after go-live** means deploying the previous backend release. The database only moves forward, and every migration is backward-compatible for one release. Never roll the frontend back to a build without `VITE_API_URL`: it would show local sample data as if it were real.

**Go-live checklist:**
- Razorpay live keys are only on the server.
- Webhook secret set.
- Point-in-time backups on.
- Nightly reconciliation alerting.
- Audit export tested.
- The `/test/reset` route is absent from the production build.
- Demo OTP codes and PINs removed.
- Counter devices registered.
- The manager PIN policy is checked.

---

## 10. Decisions needed before M1

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | Carry unused credit forward (the toggle exists but isn't enforced) | Ship v1 without it and hide the toggle. If wanted later: limit = daily + min(daily, unused yesterday), computed from `credit_daily`. |
| D2 | Partial refunds on an order paid partly by company credit or a pass | Refund what the customer paid first. Give back the pass meal and company credit only when the whole order is cancelled. A refund above the customer-paid part becomes a credit note on the company invoice, approved by the admin. |
| D3 | Proving identity at the counter for credit and passes | A rotating QR code in the customer app (signed, valid 60 s), scanned by the counter. A one-time code by SMS or WhatsApp as the fallback. Phone number alone only to *look up*, never to charge. |
| D4 | When a group member's credit is taken | Held at join and reversed on leave, drop, cancel or expiry (as planned above). |
| D5 | How long credit and pass are held for an unpaid online order | 15 minutes, then cancelled automatically, with everything given back. |
| D6 | One phone per employee or several | One linked account at a time. Verifying from a new phone moves the link (audited). |
| D7 | Where the backend code lives and where it runs | `backend/` in this repository, deployed separately, with any managed PostgreSQL 15+ that has point-in-time recovery. |
| D8 | Money units in the API | Paise everywhere on the server and API. Rupees only inside the frontend, converted in `packages/api`. |
