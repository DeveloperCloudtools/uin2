# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

- `npm run dev`: dev server (Turbopack) on http://localhost:3000. `localhost` uses `DATABASE_URL`.
- `npm run build`: runs `prisma generate`, then `next build`.
- `npm run lint`: ESLint.
- `node --test "lib/*.test.mjs"`: runs all unit tests with the built-in Node test runner. There is no test script and no test framework.
- `node --test lib/planLimits.test.mjs`: runs a single test file.
- `npm run db:migrate:all`: runs `prisma migrate deploy` against **every** hotel in `hotels.json`, one after another (reads `.env`).
- New migrations go in `prisma/migrations/` (MySQL). `prisma/migrations_backup/` is not used.

## Architecture

The stack is Next.js 16 (App Router), React 19, Prisma (MySQL), next-auth v4 (credentials), Tailwind v4 and HeroUI. The code is mostly plain JavaScript (`.js`/`.mjs`); only the root `app/layout.tsx` and `app/page.tsx` are TS. UI text, error messages, comments and commit messages are in Portuguese (pt-PT). Commits use gitmoji: `✨ feat: …` and `🐛 fix: …`.

### Multi-tenant: one database per hotel

- Read the README section "Multi-hotel databases" for env and deploy details.
- `lib/requestHotelConfig.js` reads the request `Host` header. It matches the first host label to a `subdomain` in `hotels.json` (logic in `lib/hotelConfigCore.mjs` / `lib/hotelConfig.mjs`). Each entry's `connectionString` and other values are `${ENV_VAR}` references.
- `lib/prisma.js` exports `prisma` as a **Proxy** and does not export a `PrismaClient`. Every call resolves the hotel for the current request and uses a cached client for that database. This has three consequences:
  - Every model call returns a Promise, even property access chains: `prisma.Model.method(...)`.
  - `prisma` only works inside a request scope (it calls `headers()`). Outside a request it falls back to `DATABASE_URL`.
  - Model names are mixed case, as in the schema (`prisma.Areas`, `prisma.users`, `prisma.users_FO`, `prisma.planConditions`). Check `prisma/schema.prisma` for the exact names.
- `instrumentation.js` runs `refreshReservationAvailability()` (`lib/availability.js`) at startup and then every day at 00:05 UTC.

### Auth and permissions

- **Backoffice (BO)** pages live under `app/backend/` and sign in through next-auth (`lib/auth-options.js`, at `/backend/login`). The session holds permission keys, `isSuperAdmin` and `isAdmin`. Plans can narrow permissions (`lib/planPermissions.mjs`, `lib/effectivePermissions.mjs`). Expired accounts (`expired_at`, compared by date in Europe/Lisbon) are deactivated when they sign in.
- **Frontoffice (FO)** guests use their own cookie session (`userFOSession`, table `users_FO`), read with `lib/foSession.js`. Guest flows are `app/homepage`, `app/table-reservation` and `app/service-reservation`. Confirming a reservation requires an FO login.
- `proxy.js` is the Next 16 replacement for `middleware.js`. It covers `/backend/*` and `/api/*` and uses `getRequiredPermissions(pathname, method)` from `lib/backendAccess.mjs`. That function maps each path and method to the permission keys it needs. When you add a protected page or API route, also add it there. Some public API routes are allowed through on purpose, so check that file.
- Plan limits: `lib/planLimits.mjs` (`validatePlanActiveLimit`) caps how many records can be visible at once, based on `planConditions` of the first `properties` row. On failure, API routes return `{ error, code: "PLAN_LIMIT_EXCEEDED" }` with status 400, and the UI shows `components/PlanLimitModal.js`.

### Layout and conventions

- API routes are `app/api/<resource>/route.js` and `app/api/<resource>/[id]/route.js`. They export `GET`/`POST`/`PUT`/`DELETE` and return `Response.json`. Business rules and validation live in `lib/` as small pure functions, often `.mjs`, with a `*.test.mjs` next to them. Put new logic there so it can be tested.
- BO CRUD pages are under `app/backend/(withSidebar)/<resource>/page.js`. They are client components that call `/api/...` with `fetch`. Navigation is in `components/layout/Sidebar.js`.
- Orderable lists use an `order_id` column, with `lib/orderIds.js` (`getNextOrderId`, `reorderRecords`) and `hooks/useOrderableRows.js`.
- Content is multilingual through numbered columns (`area_name1`…`area_name5`). The number is the language's `lang_order` from the `languages` table. Static UI strings use `app/hooks/useTranslations.js` with `public/locales/{pt,en}.json`. The language is chosen by `localStorage.lang` (1 = pt, 2 = en) and changes on the `languageChanged` window event.
- Images and files go to MinIO/S3 (`lib/minio.js`), one bucket per hotel (`MINIO_BUCKET`). Email is sent with nodemailer (`lib/email.js`).
