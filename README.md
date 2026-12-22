<img src="packages/ui/src/assets/sigmanix-logo.png" alt="Sigmanix" height="48">

# FoodHub frontend

The three FoodHub web apps for the Sigmanix cafeteria, in one repository:

For the prototype they run as **one site with one sign-in page**:

| Part | Folder | Who uses it | Address |
| --- | --- | --- | --- |
| Sign-in (everyone) | `apps/customer` | Customer, Staff and Admin tabs | `/login` |
| Customer app (PWA) | `apps/customer` | Employees, members, guests on phones | `/` |
| Staff app (PWA) | `apps/staff` | Kitchen, counter, runners, pickup TV | `/staff/` |
| Admin portal | `apps/admin` | Cafeteria admin, company HR/finance | `/admin/` |

The staff app and admin portal send anyone not signed in to `/login` with the right tab open. All three share one demo database in the browser (localStorage), so an order placed in the customer app shows up on the kitchen screen, runner app and admin portal straight away.

Built with React 18, Vite 5 and React Router 6. No backend is needed: every screen works on sample data until `VITE_API_URL` is set.

## Run it on your laptop

Needs Node.js 20 or newer.

```bash
npm install          # once, from this folder
npm run dev          # http://localhost:5173  (staff at /staff/, admin at /admin/)
npm test             # rule tests: company meal credit and meal pass, including requests that race
```

`npm test` runs Node's built-in test runner (`node --test`) on the files in `tests/`. No browser or extra packages are needed: the tests call the same API client the apps use, with an in-memory stand-in for localStorage.

### Rollup on Windows (Smart App Control)

The project builds with the WebAssembly version of Rollup instead of the usual native one. Rollup is the bundler Vite uses for `vite build`.

- **Why.** The standard `rollup` package loads a native file from `@rollup/rollup-win32-x64-msvc`. Windows 11 **Smart App Control** blocks native files that are unsigned and not yet widely seen, and that one is both. `npm run build` then failed with `ERR_DLOPEN_FAILED: An Application Control policy has blocked this file`.
- **What we use instead.** [`@rollup/wasm-node`](https://www.npmjs.com/package/@rollup/wasm-node) is the same Rollup release compiled to WebAssembly. It has the same version number and API but no native file, so nothing can be blocked. Vite 5 needs `rollup ^4.20.0`, and the alias gives it 4.71.1.
- **How it's set up.** Two entries in the root `package.json`:

  ```json
  "overrides":       { "rollup": "npm:@rollup/wasm-node@^4.71.1" },
  "devDependencies": { "rollup": "npm:@rollup/wasm-node@^4.71.1" }
  ```

  The override makes Vite's own `rollup` dependency resolve to the WebAssembly build. The matching root devDependency is needed too:
  - npm requires an override for a package that is also a direct dependency to use the same spec.
  - Without it, a lock file that already had native Rollup kept it.

  `package-lock.json` therefore has no `@rollup/rollup-*` native packages. Don't edit or replace files in `node_modules` by hand to work around this.
- **Cost.** Production builds can be somewhat slower than with native Rollup. The dev server hardly uses Rollup, so it isn't noticeably affected. The built files are the same.
- **Vercel and Linux.** `npm ci` installs the same WebAssembly build from the lock file, so CI and Vercel build exactly what you build locally. No platform-specific package is needed.
- **Undoing it.** You can remove both entries and run `npm install`. That only works on machines where the native file is allowed: Smart App Control off, or a future Rollup release that it trusts. Then run `npm run build` to check.
- **When upgrading Vite.** Keep the alias range in step with the `rollup` range the new Vite version asks for. Vite 6 also uses Rollup 4, so `^4.71.1` still fits.

## Deploy (Vercel)

`vercel.json` builds all three apps into one `site/` folder (`npm run build:site`) and serves the customer app at `/`, the staff app at `/staff/` and the admin portal at `/admin/`. Run `npm run preview:site` to try the built site locally.

Demo sign-ins (sample data only):

| App | Sign in as | How |
| --- | --- | --- |
| Customer | Venu, Sigmanix employee with meal credit | `9876543210`, code `1234` |
| Customer | Aparna, Brightpath employee | `9000000001`, code `1234` |
| Customer | Kiran, no company, has a Lunch Pass 20 meal pass | `9000000002`, code `1234` |
| Customer | New user | any other number starting 6–9, code `1234`, then name and optional work e-mail (no e-mail code) |
| Customer | Guest | "Continue as guest": pickup or dine-in only, UPI or card only |
| Staff | Lakshmi, cashier | PIN `1111`: counter billing and pickup screen |
| Staff | Srinu, cook | PIN `2222`: kitchen display |
| Staff | Ravi, runner | PIN `5555`: runner app |
| Staff | Suresh, shift manager | PIN `9999`: every screen, approves voids and cash differences |
| Admin | Venu, cafeteria admin | `venu@sigmanix.com`, code `123456`: everything |
| Admin | Suresh, cafeteria manager | `suresh@sigmanix.com`: no corporate or settings; refunds up to ₹500; can't change prices |
| Company | Meera, HR at Brightpath | `hr@brightpath.in`: own employees, approvals and invoices only |
| Company | Rohit, finance at Sigmanix | `finance@sigmanix.com`: same, for Sigmanix |

Any other admin e-mail is refused. Staff PINs only open the screens their role allows. Five wrong codes or PINs lock the form for a short while.

Data is saved in the browser's local storage, so it survives a refresh. Each app runs on its own address and keeps its own copy: an order placed in the customer app does not reach the kitchen screen, and a menu edit in admin does not reach the customer app, until the backend is connected. Screens inside the staff app (kitchen, counter, runner, pickup TV) share one order board, including across tabs. Use "Reset demo orders" on the staff sign-in screen or "Reset demo data" in admin **Settings** to start again.

## Screens

**Customer app** (`apps/customer/src/pages`)
Splash · Login (mobile → code → name and optional work e-mail) · Home and menu (open or closed, sold-out and low-stock, food preferences, Telugu and Hindi names) · Customise dish · Cart and checkout (desk / pickup / dine-in with table, real floor-run slots, daily meal credit within the company's hours, vouchers, choice of payment method, swipe to pay) · Live tracking (pickup or delivery code, cancel until the kitchen accepts, rating) · Orders (active and past orders, reorder, invoices) · GST invoice (printable) · Help and complaints · Group order (start, share link `/g/<code>`, join, cut-off, unpaid members) · Meeting food (date, time and lead-time checks, room clash check, approval above ₹1,500) · Lunch Club rewards (one spin a day after ordering, vouchers) · Meal pass `/plans` (monthly plans, buy or renew, pause days for leave, cancel with refund of unused meals, meals used) · Profile (name, linked work e-mail, credit left today, language, food preferences, notifications).
QR stickers open `/q/<place-id>` (for example `/q/desk-12`), which sets the delivery place and opens the menu.

**Staff app** (`apps/staff/src/pages`)
Device and PIN login (role-checked, resume shift, end shift) · Kitchen display (allergy check before bump, mark dish sold out, recall, colour timers, all-day counts) · Counter billing (cash with change, UPI QR, card, meal credit or meal pass by phone with split payment, pickup-code handover, bills list with manager-approved void, tables, shift close with cash count) · Runner app (pick only ready bags, 3 tries at the delivery code, photo for a drop shelf) · Pickup TV screen.

**Admin portal** (`apps/admin/src`)
Sign in (approved e-mails only) · Dashboard with live alerts · Orders (refund with limits and manager PIN, cancel with reason, reassign runner, history) · Menu (add, edit, bulk CSV upload, price-change checks) · Inventory (receive with bill number, closing count, wastage, purchase order) · Staff (add, edit, reset PIN with weak-PIN check, deactivate, permissions) · Corporate accounts (add company, allowance rules, catering approvals, invoices) · Meal passes (plans and prices, on/off sale, pause and refund rules, pass holders, cancel with refund, CSV) · Reports (Excel/CSV and PDF export) · Settings (GSTIN and FSSAI checks, opening hours, ordering switches, QR sticker sheet, portal access, activity log).

**Company portal** (same address as admin, signed in with an HR or finance e-mail)
Overview · Employees and meal credit (add by company e-mail only, pause, remove, export, allowance rules) · Catering approvals · Monthly invoices (view, print, dispute).

## Folder layout

```
apps/
  customer/   React + Vite, PWA (manifest + service worker in public/)
  staff/      React + Vite, PWA with offline POS queue
  admin/      React + Vite, not indexed by search engines
packages/
  ui/         colours, fonts (self-hosted), buttons, icons, shared components, Sigmanix logo (src/assets)
  data/       sample data used until the backend is connected
  api/        one API client for all apps; returns sample data while VITE_API_URL is empty
```

## Connecting the backend

Set these in each app (copy `.env.example` to `.env.local`, or set them in Cloudflare Pages per environment):

| Variable | What it is |
| --- | --- |
| `VITE_API_URL` | FastAPI base address, for example `https://api.foodhub.in`. Empty = sample data. |
| `VITE_WS_URL` | WebSocket address for live order updates, for example `wss://api.foodhub.in/ws` |
| `VITE_RAZORPAY_KEY_ID` | Razorpay **public** key ID only. Never put secret keys in any `VITE_` variable: they are visible in the browser. |
| `VITE_APP_ENV` | `local`, `staging` or `production` |

`packages/api/src/index.js` lists the endpoint each function expects (`POST /auth/otp`, `POST /auth/verify`, `GET /menu`, `POST /orders` (with `creditAmount` when company credit pays part), `GET /orders/:id`, `POST /catering`, `POST /credit/use` (company credit at the counter), and for the meal pass `GET /passes/plans`, `POST /me/passes`, `PUT /me/passes/:id/pause`, `POST /me/passes/:id/cancel`, `POST /passes/:id/use`). Screens still use `packages/data` directly in places; swap those reads for `api` calls as each endpoint goes live.

## Company meal credit

Each employee gets one daily allowance: the company's amount, during the company's meal times (lunch and snacks unless the company sets others). Every channel spends the same allowance:
- app orders
- group orders, whether hosting or joining
- counter bills

The rules:

- **One allowance per person, not per device.** It's tied to the work e-mail (lower-cased), and to the phone number only when there is no e-mail. Signing in on a second phone doesn't give a second allowance.
- **HR pause and company status apply.** Employees HR has paused, and companies that aren't active, get no credit on any channel.
- **Refused whole, never partly.** An order or bill asking for more credit than is left is refused with "Your meal credit changed: ₹40 left. Check the bill and try again." Nothing reaches the kitchen. When an order uses credit and a meal pass together, both are charged or neither is.
- **One charge per order or bill.** A retried request with the same order or bill number is not charged again. Cancelling an order (by the customer or the cafeteria) or voiding a counter bill gives the credit back.
- **The counter charges first.** It charges credit (`POST /credit/use`) before the bill is made. If the credit was spent elsewhere a moment earlier, no bill is created, and the cashier takes payment another way.

In the demo, the ledger is `foodhub.credit` in localStorage, shared by all three apps. `packages/api` runs each check-and-charge one at a time. In a browser it uses the Web Locks API, so this holds across tabs. `npm test` checks the rules, including 10 orders sent at once (exactly one gets the credit).

**The backend must give the same guarantee in the database**, because two servers or two requests can race:
- Take the employee from the signed-in session, or from the counter's lookup. Don't take them from the request body.
- Treat `creditAmount` only as what the customer saw. Refuse if it's no longer available.

```sql
CREATE TABLE credit_use (               -- one row per order or counter bill that used credit
  order_no   text PRIMARY KEY,          -- a retried request cannot charge twice
  employee   text NOT NULL,             -- work e-mail, lower-case
  company_id text NOT NULL,
  day        date NOT NULL,
  meal_time  text NOT NULL,
  amount     integer NOT NULL CHECK (amount > 0),
  channel    text NOT NULL,             -- app, group, counter
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE credit_daily (
  employee text NOT NULL,
  day      date NOT NULL,
  used     integer NOT NULL DEFAULT 0,
  PRIMARY KEY (employee, day)
);
```

In the **same transaction** as creating the order or bill:

```sql
INSERT INTO credit_use (order_no, employee, company_id, day, meal_time, amount, channel)
VALUES ($order, $employee, $company, $day, $meal_time, $amount, $channel)
ON CONFLICT (order_no) DO NOTHING RETURNING order_no;   -- no row: already charged, skip the rest

INSERT INTO credit_daily (employee, day) VALUES ($employee, $day) ON CONFLICT DO NOTHING;
UPDATE credit_daily SET used = used + $amount
 WHERE employee = $employee AND day = $day AND used + $amount <= $daily_amount
RETURNING used;   -- no row: roll back and answer 409 credit_changed with the amount left
```

The conditional `UPDATE` locks the employee's row for the day. A second request waits and then re-checks the limit, so concurrent requests can't go over it.

Cancelling or voiding deletes the `credit_use` row and subtracts its amount from `credit_daily`, in one transaction. Check the meal time and the HR and company status in the same transaction.

## Build

```bash
npm run build            # all three apps
npm run build:customer   # one app; output in apps/customer/dist
```

## Deploy to Cloudflare Pages

Create one Pages project per app, all from this repository:

| Setting | Customer | Staff | Admin |
| --- | --- | --- | --- |
| Root directory | repository root | repository root | repository root |
| Build command | `npm ci && npm run build:customer` | `npm ci && npm run build:staff` | `npm ci && npm run build:admin` |
| Output directory | `apps/customer/dist` | `apps/staff/dist` | `apps/admin/dist` |
| Build watch paths | `apps/customer/**`, `packages/**` | `apps/staff/**`, `packages/**` | `apps/admin/**`, `packages/**` |
| Environment variable | `NODE_VERSION=20` | `NODE_VERSION=20` | `NODE_VERSION=20` |

Each app has no top-level `404.html`, so Cloudflare Pages serves `index.html` for every path and links like `/q/desk-12` work. `public/_headers` sets long caching for `/assets/*` and no caching for `index.html` and `sw.js`, so new releases show up on refresh. Put Cloudflare Access in front of the admin address.

## Before going live

- Replace sample data with API calls and remove the demo codes, PINs and demo account lists from the login screens.
- Enforce every rule on the server as well: credit limits, stock, refund limits, roles and PIN lockouts are only checked in the browser today. For company credit, follow "Company meal credit" above: a conditional update in the same transaction as the order, with one ledger row per order.
- Confirm the GST rate (`TAX_RATE` in `packages/data`) with your CA, and whether GST on a meal pass is charged when it is bought or as meals are used.
- Meal pass: switch a pass on only from the Razorpay payment webhook, and take the pass meal in the same database transaction as the order or counter bill, so one meal cannot be used twice.
- Add real dish photos if wanted; the plate drawings are placeholders.
- Test on a low-cost Android phone on 4G, the kitchen tablet and an iPhone.
