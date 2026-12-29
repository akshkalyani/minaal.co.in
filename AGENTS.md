# AGENTS.md — Minaal Publicity repository

Instructions for AI coding agents working in this repo. Read this file fully before
making a change. When this file and the code disagree, trust the code and update this file.

## 1. What this repo is

One React app that serves three products:

| Product                                                                                                      | Who uses it        | Where it runs         | Entry                           |
| ------------------------------------------------------------------------------------------------------------ | ------------------ | --------------------- | ------------------------------- |
| **Website** — public marketing site for an outdoor-advertising agency (hoardings, kiosks) in Rajkot, Gujarat | Public, Google     | `minaal.co.in`        | `src/website/WebsiteRoutes.jsx` |
| **IT mini-site** — separate brand page                                                                       | Public             | `minaal.co.in/it`     | `src/it/ITHome.jsx`             |
| **Studio** — proposal builder, shared site inventory and GST invoice generator                                | Staff only (login) | `studio.minaal.co.in` | `src/studio/StudioRoutes.jsx`   |

Vercel serverless functions in `api/` handle auth, GST lookup and inventory. MongoDB stores the shared inventory.

## 2. Stack and commands

- Create React App (`react-scripts` 5), React 18, React Router 6. **Plain JavaScript/JSX — no TypeScript.**
- Plain CSS files. No Tailwind, no CSS modules, no styled-components.
- Hosting: Vercel. `vercel.json` rewrites every non-file, non-`/api` path to `index.html`.

| Task                              | Command         | Notes                                                     |
| --------------------------------- | --------------- | --------------------------------------------------------- |
| Install                           | `npm install`   |                                                           |
| Website dev                       | `npm start`     | `/api/*` does **not** work here                           |
| Full dev (website + Studio + API) | `npx vercel dev --listen 3000` | Needed for Studio login, inventory and GST lookup |
| **Verify a change**               | `npm run build` | Must end with "The build folder is ready to be deployed." |

There are no automated tests. `npm run build` is the minimum check after every change.
Lint warnings are acceptable; errors are not.

## 3. Directory map

```
api/                        Vercel serverless functions (Node ESM, *.mjs)
  _lib/requireAuth.mjs      verifies session cookie; use in every protected handler
  auth/login.mjs            POST — checks ADMIN_USERS, sets HttpOnly cookie
  auth/me.mjs               GET  — returns {email, role, name} or 401
  auth/logout.mjs           POST — clears cookie
  gst/verify.mjs            GET ?gstin= — CEO only, uses RAPIDAPI_KEY
  inventory/list.mjs        GET shared sites for management and CEO
  inventory/one.mjs         POST to add, PUT to edit, DELETE to remove a site
  inventory/upload.mjs      POST to import up to 1,000 sites by address
server/mongo.mjs            cached MongoDB connection and unique address index
server/inventory.mjs        site validation and update helpers
server/gstLookup.mjs        server-only logic shared by api handlers
public/                     static assets; public/studio/ holds PPT templates + LetterHead.pdf
src/
  App.jsx                   chooses StudioRoutes (studio host) or WebsiteRoutes (everything else)
  website/
    WebsiteRoutes.jsx       every public route; /it; /studio/* (dev only — prod redirects to studio host)
    WebsiteLayout.jsx       Navbar, Footer, loading screen, page fade, scroll effects
    components/             Navbar, Footer, SEOHead, ...; ui/ = primitives; sections/ = page blocks; scroll/
    pages/                  Home, About, Services, Portfolio, Clients, Contact, legal; seo/ = SEO landing pages
    data/site.js            ALL website copy and lists (nav links, contact, services, clients, campaigns)
  it/                       IT mini-site; ITHome.jsx + components/ (own CSS: components/IT.css)
  studio/
    StudioRoutes.jsx        Studio route tree (relative paths)
    StudioLayout.jsx        top nav, avatar menu, nav-action slot
    studioPaths.js          isStudioHost, studioPath() — use for EVERY Studio link/redirect
    auth/                   auth.js (client), StudioGuard.jsx, StudioLogin.jsx
    context/NavActionsContext.js
    context/InventoryContext.jsx                shared inventory loaded after authentication
    features/inventory/InventoryManager.jsx     site management and Excel import/export
    features/presentation/PPTGenerator.jsx      proposal builder (pptxgenjs)
    features/invoice/InvoiceGenerator.jsx       invoice form + live PDF preview
    features/invoice/invoicePdf.js              invoice maths + PDF rendering (pdf-lib)
  shared/
    data/siteList.js        original 18 sites, offered for import into an empty inventory
    hooks/useMediaQuery.js  useIsMobile()
  styles/
    minaal.css              website design system (mn- prefix)
    scroll.css              scroll effects
    studio.css              Studio styles (st-, ppt-, inv-, iv- prefixes)
  App.css                   legacy styles still used by SEO, legal and IT pages
```

Do not edit `build/`, `node_modules/`, `.vercel/`, or `package-lock.json` by hand.

## 4. Hard rules

1. **Never put secrets in `src/`.** Everything under `src/` ships to the browser. That includes
   passwords, password hashes, API keys and private rates. Secrets go in Vercel env vars and are
   read only in `api/` or `server/`. `REACT_APP_*` variables are public, not secret.
2. **Never commit `.env*`.** They are git-ignored; keep it that way.
3. **Every protected API handler starts with `requireAuth`:**
   ```js
   import { requireAuth } from "../_lib/requireAuth.mjs";
   export default async function handler(req, res) {
     const user = await requireAuth(req, res, ["ceo"]); // roles: "ceo", "management"; [] = any logged-in user
     if (!user) return;
     res.setHeader("Cache-Control", "private, no-store");
     // ...
   }
   ```
4. **Studio links and redirects always use `studioPath()`** from `src/studio/studioPaths.js`,
   e.g. `navigate(studioPath("invoice"))`. Never hard-code `/studio/...`. The same code runs at
   `/` on the studio domain and at `/studio` in local development.
5. **Do not add npm dependencies** unless the task requires one; say why. Load heavy libraries
   (`pptxgenjs`, `xlsx`, `pdf-lib`, `jszip`) with dynamic `await import(...)` inside the function
   that needs them, never at the top of a page file.
6. **Keep diffs minimal.** Don't reformat, rename, or "clean up" code you weren't asked to touch.
7. **Read a file before editing it.** Line numbers in these docs drift; search for the code.
8. **macOS filesystem is case-insensitive.** To rename only the case of a file or folder, go
   through a temporary name (`mv IT tmp && mv tmp it`), or imports break on Linux (Vercel).
9. **Don't commit or push** unless the user asks. Commit messages follow
   `[V2] - Short description of the change`.

## 5. Conventions

### General

- Function components and hooks only.
- Money in India: format with `toLocaleString("en-IN")` (1,00,000 grouping). Show `₹` in the UI.
- Default to no comments. Add a short one only when the reason is not obvious.

### CSS

| Area                 | File                       | Class prefix |
| -------------------- | -------------------------- | ------------ |
| Website              | `src/styles/minaal.css`    | `mn-`        |
| Studio shell / forms | `src/styles/studio.css`    | `st-`        |
| Proposal builder     | `src/styles/studio.css`    | `ppt-`       |
| Invoice generator    | `src/styles/studio.css`    | `inv-`       |
| Inventory            | `src/styles/studio.css`    | `iv-`        |
| IT site              | `src/it/components/IT.css` | `it-`        |

Add new rules to the file for that area, using its prefix. Reuse existing CSS variables
(`--mn-*` for the website, `--st-*` for Studio) instead of new hard-coded colours.

### Website

- Change copy, links, services, clients and campaigns in `src/website/data/site.js`, not in JSX.
- Build pages from `components/ui` and `components/sections` before writing new markup.
- Every page sets its title and meta through `<SEOHead title description canonical />`.
- Use `useIsMobile()` from `src/shared/hooks/useMediaQuery.js` for mobile-only rendering.

### Studio React pitfalls (both bugs have happened here)

- **Never define a component inside another component.** Inputs lose focus on every keystroke.
  Define row and sub-components at module level (wrap in `React.memo` if needed). Pass handlers
  created with `useCallback` that use the functional `setState(prev => ...)` form.
- **Buttons injected into the top nav go stale.** The nav slot is set inside a `useEffect`, so any
  function it calls captures old state. Use a ref that you refresh every render:
  ```js
  const actionRef = useRef(null);
  actionRef.current = () => doThing(); // runs every render → always current state
  useEffect(() => {
    setNavSlot(<button onClick={() => actionRef.current?.()}>Do thing</button>);
    return () => setNavSlot(null);
  }, [busy, setNavSlot]);
  ```

## 6. Recipes

### Add a public website page

1. Create `src/website/pages/NewPage.jsx`. Use `SEOHead`, plus `ui/` and `sections/` components.
2. In `src/website/WebsiteRoutes.jsx`, add `const NewPage = lazy(() => import("./pages/NewPage.jsx"));`
   and a `<Route path="/new-page" element={<NewPage />} />` **inside** the `<WebsiteLayout />` route,
   above the `path="*"` catch-all.
3. If it belongs in the menu, add it to `NAV_LINKS` / `FOOTER_LINKS` in `src/website/data/site.js`.
4. Run `npm run build`.

### Add an SEO landing page

Same steps as a public page, with the file in `src/website/pages/seo/`. City pages can reuse
`CityAdvertisingPage` or `components/CityPageTemplate.jsx`.

### Add a Studio feature

1. Create `src/studio/features/<name>/<Name>.jsx`.
2. Add a lazy import and `<Route path="<name>" element={<Name />} />` in `src/studio/StudioRoutes.jsx`,
   inside the `<StudioLayout />` route. Paths are relative: no leading slash.
3. Add a `NavLink` with `to={studioPath("/<name>")}` in `src/studio/StudioLayout.jsx`. For a
   restricted feature, wrap it in a role check like the invoice link: `session?.role === "ceo"`.
4. For a restricted feature, also redirect inside the component (see the `InvoiceGenerator` CEO
   guard) **and** protect its API with `requireAuth(req, res, ["ceo"])`. The UI check is only
   cosmetic; the API check is the real one.
5. Put page-level actions in the top nav with `useNavActions()` (see §5 pitfalls).
6. Full-height tools set `.st-main` to `overflow: hidden` on mount and restore it on unmount,
   like the existing features.
7. Styles go in `src/styles/studio.css` under a new prefix.

### Add an API endpoint

1. Create `api/<area>/<name>.mjs`, exporting `default async function handler(req, res)`.
2. Check `req.method` and return 405 with an `Allow` header if it's wrong.
3. Call `requireAuth` first unless the endpoint really is public.
4. Read secrets from `process.env`. Put shared logic in `server/` (`*.mjs`).
5. Call it from the client with `fetch("/api/<area>/<name>")`. The session cookie goes along
   automatically.
6. Test with `vercel dev`. Then tell the user which env vars to add in Vercel → Project → Settings →
   Environment Variables, and remind them to redeploy.

### Add or change a hoarding/kiosk in the inventory

Use **Studio → Inventory**. For an empty database, **Use 18 existing sites** offers an optional
import from `src/shared/data/siteList.js`. A login never inserts or restores sites.
The proposal builder and invoice generator use `useInventory()` for suggestions.
Edits and removals use `_id` and `updatedAt` to detect stale records. Excel import matches
addresses ignoring case and repeated spaces. Use Edit to rename an address.
Keep dimensions in feet as strings for hoardings and use `poles` and `displays` for kiosks.

## 7. Feature notes

### Auth (Studio)

- For local sign-in with existing accounts, add `STUDIO_USE_LIVE_LOGIN=true` and a unique local
  `JWT_SECRET` to the ignored `.env`. Run `npx vercel dev --listen 3000` and open
  `http://localhost:3000/studio`. This development-only option verifies the submitted sign-in
  with `https://studio.minaal.co.in/api/auth/login` and signs a separate local session.
  Inventory and GST requests still use local configuration. Keep production secrets on Vercel.
- For offline development leave that flag unset and configure local `ADMIN_USERS` and `JWT_SECRET`.
- The server is the authority. `api/auth/login.mjs` compares bcrypt hashes from `ADMIN_USERS` and
  sets an `HttpOnly; Secure; SameSite=Strict` cookie (8h JWT signed with `JWT_SECRET`).
- `src/studio/auth/auth.js` keeps only a cached `{email, role, name}` in `sessionStorage` for display.
  `StudioGuard` calls `/api/auth/me` on load. Never trust the cached copy for access control.
- Roles: `ceo` (everything), `management` (proposal builder and full inventory access).

### Invoice generator

- `invoicePdf.js` is the single source of truth for invoice maths **and** PDF layout. The live
  preview (an `<iframe>` of the real PDF) and the download both call `generateInvoicePdf`. Never
  draw invoice content anywhere else.
- Maths is in integer **paise**. Discount is split across lines in proportion to their value.
  GST is grouped by rate; CGST+SGST (intra-state), IGST (inter-state), or none.
- The PDF uses built-in Helvetica, which has no `₹` glyph. Print `Rs.` in the PDF; `clean()`
  replaces unsupported characters.
- The letterhead `public/studio/LetterHead.pdf` is copied onto every page. Content stays inside
  the margins (`marginTop/Bottom/Left/Right`) so it never covers the printed header or footer.
- Bank details, signatory and billing terms are anchored to the bottom of the last page.
  `STAMP_GAP` leaves room for a stamp/seal. There are no page numbers, by design.
- GSTIN lookup goes through `/api/gst/verify`. That handler adds district/state from the free
  `api.postalpincode.in` lookup. The user applies the results with a "Prefill" button.

### Proposal builder (PPTGenerator)

- Exports PPTX (`pptxgenjs`) and PDF. Imports a PPTX (JSZip + XML parsing), Excel (`xlsx`), and
  merges several PPTX files.
- Cover, T&C and Thank-you slides must always exist. Pass any new slide array through
  `ensureMandatorySlides()`.
- Rates use Indian grouping through `fmtRate()`. A client name is required before download.

## 8. Environment variables (Vercel)

| Name           | Used in                           | Purpose                                                                 |
| -------------- | --------------------------------- | ----------------------------------------------------------------------- |
| `ADMIN_USERS`  | `api/auth/login.mjs`              | One-line JSON array: `[{"email","role","name","hash"}]` (bcrypt hashes) |
| `JWT_SECRET`   | `api/_lib/requireAuth.mjs`, login | 32+ random bytes, e.g. `openssl rand -base64 32`                        |
| `STUDIO_USE_LIVE_LOGIN` | `api/auth/login.mjs` | Optional local-only setting for account verification with Minaal Studio |
| `RAPIDAPI_KEY` | `api/gst/verify.mjs`              | GST verification provider key                                           |
| `MONGODB_URI`  | `server/mongo.mjs`                | Server-only MongoDB connection string                                   |
| `MONGODB_DB`   | `server/mongo.mjs`                | Database name (defaults to `minaal`), collection `hoardings`             |

Use a database user with read/write and index creation permissions on the inventory database.
Allow connections from the Vercel runtime. Use a separate database for development.

To make a bcrypt hash: `node -e "console.log(require('bcryptjs').hashSync('PASSWORD', 12))"`.
Env changes take effect only after a redeploy.

## 9. Known issues / backlog

- No rate limiting on `api/auth/login.mjs`. Suggested fix: Upstash Redis via the Vercel Marketplace.
- `jszip` is used by the PPTX import but is only a transitive dependency. Add it to `package.json`
  before relying on it in new code.
- No unit tests. If you add tests, put them next to the file as `*.test.js` and run with `npm test`.
- `src/website/pages/seo/BillboardAdvertisingRajkot..jsx` has a double dot in its name. It and
  `GujaratAdvertisingHub`, `HoardingsRajkot` and `GujaratOutdoorAdvertisingPage` have no route.
- `README.md` and `COMPLETE_GUIDE.md` predate the current structure; this file is the current reference.

## 10. Before you say "done"

- [ ] `npm run build` succeeds.
- [ ] No secrets or credentials were added under `src/`.
- [ ] New routes, links and API calls follow the recipes above (`studioPath`, `requireAuth`, lazy imports).
- [ ] You changed only what the task needed.
- [ ] Your summary lists the files changed, plus any Vercel env vars or manual steps the user must do.
