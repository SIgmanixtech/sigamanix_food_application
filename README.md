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
```

## Deploy (Vercel)

`vercel.json` builds all three apps into one `site/` folder (`npm run build:site`) and serves the customer app at `/`, the staff app at `/staff/` and the admin portal at `/admin/`. Run `npm run preview:site` to try the built site locally.

Demo sign-ins (sample data only):

| App | Sign in as | How |
| --- | --- | --- |
| Customer | Venu, Sigmanix employee with meal credit | `9876543210`, code `1234` |
| Customer | Aparna, Brightpath employee | `9000000001`, code `1234` |
| Customer | Kiran, no company | `9000000002`, code `1234` |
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
Splash · Login (mobile → code → name and optional work e-mail) · Home and menu (open or closed, sold-out and low-stock, food preferences, Telugu and Hindi names) · Customise dish · Cart and checkout (desk / pickup / dine-in with table, real floor-run slots, daily meal credit within the company's hours, vouchers, choice of payment method, swipe to pay) · Live tracking (pickup or delivery code, cancel until the kitchen accepts, rating) · Orders (active and past orders, reorder, invoices) · GST invoice (printable) · Help and complaints · Group order (start, share link `/g/<code>`, join, cut-off, unpaid members) · Meeting food (date, time and lead-time checks, room clash check, approval above ₹1,500) · Lunch Club rewards (one spin a day after ordering, vouchers) · Profile (name, linked work e-mail, credit left today, language, food preferences, notifications).
QR stickers open `/q/<place-id>` (for example `/q/desk-12`), which sets the delivery place and opens the menu.

**Staff app** (`apps/staff/src/pages`)
Device and PIN login (role-checked, resume shift, end shift) · Kitchen display (allergy check before bump, mark dish sold out, recall, colour timers, all-day counts) · Counter billing (cash with change, UPI QR, card, meal credit by phone with split payment, pickup-code handover, bills list with manager-approved void, tables, shift close with cash count) · Runner app (pick only ready bags, 3 tries at the delivery code, photo for a drop shelf) · Pickup TV screen.

**Admin portal** (`apps/admin/src`)
Sign in (approved e-mails only) · Dashboard with live alerts · Orders (refund with limits and manager PIN, cancel with reason, reassign runner, history) · Menu (add, edit, bulk CSV upload, price-change checks) · Inventory (receive with bill number, closing count, wastage, purchase order) · Staff (add, edit, reset PIN with weak-PIN check, deactivate, permissions) · Corporate accounts (add company, allowance rules, catering approvals, invoices) · Reports (Excel/CSV and PDF export) · Settings (GSTIN and FSSAI checks, opening hours, ordering switches, QR sticker sheet, portal access, activity log).

**Company portal** (same address as admin, signed in with an HR or finance e-mail)
Overview · Employees and meal credit (add by company e-mail only, pause, remove, export, allowance rules) · Catering approvals · Monthly invoices (view, print, dispute).

## Folder layout

```
apps/
  customer/   React + Vite, PWA (manifest + service worker in public/)
  staff/      React + Vite, PWA with offline POS queue
  admin/      React + Vite, not indexed by search engines
packages/
  ui/         colours, fonts (self-hosted), buttons, icons, shared components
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

`packages/api/src/index.js` lists the endpoint each function expects (`POST /auth/otp`, `POST /auth/verify`, `GET /menu`, `POST /orders`, `GET /orders/:id`, `POST /catering`). Screens still use `packages/data` directly in places; swap those reads for `api` calls as each endpoint goes live.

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
- Enforce every rule on the server as well: credit limits, stock, refund limits, roles and PIN lockouts are only checked in the browser today.
- Confirm the GST rate (`TAX_RATE` in `packages/data`) with your CA.
- Add real dish photos if wanted; the plate drawings are placeholders.
- Test on a low-cost Android phone on 4G, the kitchen tablet and an iPhone.
