# Upgrade plan: React Router 6 → React Router 7

Status: **plan only, not done.** Prepared 22 Dec 2026 against the lock file in this repository.

## Why

`npm audit` reports two advisories that this upgrade clears:

| Package | Installed | Advisory range | Severity | Cleared by |
| --- | --- | --- | --- | --- |
| `react-router` | 6.30.6 | 6.0.0 – 7.18.2 | high | 7.18.3 or later (7.18.8 today) |
| `react-router-dom` | 6.30.6 | 6.0.0-alpha.0 – 7.17.0 | moderate | 7.17.1 or later |

There is no fixed 6.x release, so a major upgrade is the only way to clear them.

How exposed the current site is: the apps use React Router only in the browser ("declarative mode": `<BrowserRouter>`, `<Routes>`, `<Link>`). They have no server rendering, loaders or actions, and redirects only go to fixed paths inside the app. The advisories cover features this code doesn't use, so the risk today is low. The upgrade removes the finding and keeps the router supported.

## How the apps use the router

React Router 7 keeps every API listed here, unchanged in declarative mode:
- `Link` (16 imports)
- `useNavigate` (11)
- `useParams` (6)
- `Navigate` (6)
- `useSearchParams` (4)
- `Routes` / `Route` / `BrowserRouter` (3 each)
- `useLocation` (2)
- `NavLink` (2)

Other things checked:
- Each app has one flat `<Routes>`, with no nested `<Routes>` or `<Outlet>`.
- The only `*` routes are catch-alls that redirect (`<Navigate to="/home" replace />` and similar).
- No `<Link>`, `<NavLink>`, `<Navigate>` or `navigate()` uses a relative path or `navigate(-1)`: every target starts with `/`.
- The staff app and admin portal use `<BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>` (`/staff`, `/admin`). That works the same in v7.

## Affected files

| File | Change |
| --- | --- |
| `apps/customer/src/main.jsx`, `apps/staff/src/main.jsx`, `apps/admin/src/main.jsx` | Step 1: add `future={{ v7_startTransition: true, v7_relativeSplatPath: true }}` to `<BrowserRouter>`. Step 2: remove it again, since these become the defaults in v7. |
| `apps/customer/package.json`, `apps/staff/package.json`, `apps/admin/package.json` | `"react-router-dom": "^6.28.0"` → `"^7.18.8"`. Optional step 3: replace it with `"react-router": "^7.18.8"`. |
| `package-lock.json` | Regenerated. v7 adds `cookie` and `set-cookie-parser` (small, used by server features, tree-shaken out of these apps), and drops `@remix-run/router`. |
| The 24 files importing `react-router-dom` (only for optional step 3) | `from 'react-router-dom'` → `from 'react-router'`. |
| `README.md` | "React Router 6" → 7. |

The 24 files that import `react-router-dom`:
- `apps/admin/src/`: `Layout.jsx`, `main.jsx`, `sections/Dashboard.jsx`, `sections/company/CompanyHome.jsx`, `sections/shared.jsx`
- `apps/customer/src/`: `App.jsx`, `components.jsx`, `main.jsx`
- `apps/customer/src/pages/`: `Cart.jsx`, `Dish.jsx`, `Group.jsx`, `Help.jsx`, `Home.jsx`, `Invoice.jsx`, `JoinGroup.jsx`, `Login.jsx`, `Orders.jsx`, `Profile.jsx`, `Rewards.jsx`, `Splash.jsx`, `Track.jsx`
- `apps/staff/src/`: `lib/session.jsx`, `main.jsx`, `pages/Pos.jsx`

`packages/ui`, `packages/data` and `packages/api` don't import the router.

## Migration risks

1. **`v7_startTransition` (medium, the main behaviour change).**
   - v7 wraps router state updates in `React.startTransition`. Navigation can render one frame later, and React may keep the old screen until the new one is ready.
   - Watch for code that navigates and then reads the screen, or shared state, straight away. Examples:
     - after placing an order (`Cart.jsx` → tracking)
     - sign-in redirects (`Login.jsx`, `staff/src/lib/session.jsx`)
     - the role redirect in `admin/src/main.jsx`
     - pass purchase on `/plans`
   - Mitigation: enable the flag on v6 first (step 1), so any change is found while the version is still 6.
2. **`v7_relativeSplatPath` (low).**
   - Changes how relative links inside `*` routes resolve. This code has no relative links and no content under splat routes, so nothing should change.
   - The flag is still enabled in step 1 so it gets proved.
3. **Node and React versions (none).** v7 needs Node ≥ 20 (the repository already requires it) and React ≥ 18 (18.3.1 installed).
4. **Two router copies (low).** All three apps must move together. One app on v6 and another on v7 would install both copies; it would work, but the lock file would be confusing. Change all three `package.json` files in one commit.
5. **Bundle size (low).** The customer app is the one that matters on 4G phones. Compare the `vite build` size report for `apps/customer` before and after. v7 is similar in declarative mode, but it should be measured.
6. **Vite (none).** v7's Vite plugin is only for "framework mode", which this project doesn't use. The router works with the current Vite 5, and with Vite 6 if that upgrade lands first ([vite-6.md](vite-6.md)). The two upgrades are independent: do them in separate branches, either one first.
7. **Console warnings (positive).** v6.30 currently prints "React Router Future Flag Warning" messages in the dev console. Step 1 removes them.

## Steps

1. **On v6, in its own small commit:** add `future={{ v7_startTransition: true, v7_relativeSplatPath: true }}` to the `<BrowserRouter>` in the three `main.jsx` files. Run the regression checks (below). If something changes, fix it here, while still on v6.
2. **Upgrade the package:**
   ```bash
   git switch -c upgrade/react-router-7
   npm pkg set dependencies.react-router-dom=^7.18.8 -w apps/customer -w apps/staff -w apps/admin
   npm install
   npm ls react-router react-router-dom   # one 7.x copy of each
   npm audit                              # react-router and react-router-dom no longer listed
   ```
   Remove the `future` prop from the three `<BrowserRouter>`: in v7 these are the defaults, and the prop no longer takes those flags.
3. **Optional, can be later:** v7 recommends importing from `react-router` directly; `react-router-dom` v7 only re-exports it.
   - In the 24 files, change `from 'react-router-dom'` to `from 'react-router'`.
   - Swap the dependency in the three `package.json` files, then `npm install`.
   - This is purely mechanical, with no behaviour change.
4. Run `npm ci` from a clean `node_modules`, then the regression checks again.

## Regression checks

- `npm test`.
- `npm run dev` and `npm run build:site`, then serve `site/` with `vercel.json`'s rewrites.
- Every route loads by direct address and by in-app link:
  - Customer: `/`, `/login`, `/home`, `/cart`, `/track/<id>`, `/orders`, `/invoice/<id>`, `/plans`, `/profile`, `/g/<code>`, `/q/desk-12`
  - Staff: `/staff/`, `/staff/kitchen`, `/staff/pos`, `/staff/runner`, `/staff/display`
  - Admin: `/admin/` and each section
- Unknown paths fall back: `/nope` → `/home`, `/staff/nope` → `/staff/`, `/admin/nope` → the role's home.
- Signed-out users of the staff app and admin portal go to `/login` with the right tab open. After signing in, they land where they did before the upgrade.
- `useSearchParams`: the Login page's tab and redirect parameters, and the Help and Group links that carry parameters.
- Browser back and forward on the customer app (cart → tracking → orders).
- Placing an order, buying a pass and the counter's company-credit flow all still navigate correctly (risk 1).
- Vercel preview deployment from the branch before merging.

## Rollback

Revert the branch: the three `package.json` files, `package-lock.json`, and the `main.jsx` files and imports if changed. Then run `npm ci`. Step 1 alone can stay: the future flags are harmless on v6.
