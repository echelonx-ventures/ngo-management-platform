# Contributing to Vashundhara Foundation

## Setup

```bash
pnpm install
pnpm run build
```

### Required services

- **PostgreSQL 16** — running on localhost:5432
- **Redis 7** — running on localhost:6379

### Required environment

Copy `apps/api/.env.example` to `apps/api/.env` and fill in:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `SECRET_KEY` | JWT signing key (32+ chars, base64) |
| `ADMIN_EMAIL` | Super admin email for seeding |
| `ADMIN_PASSWORD` | Super admin password |
| `NEXT_PUBLIC_BASE_URL` | Web app URL (e.g. http://localhost:3000) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Email server |

### Database

```bash
pnpm run db:migrate:deploy   # apply migrations
pnpm run db:seed             # seed with demo data
pnpm run db:create-admin     # create super admin
```

## Development

```bash
pnpm run dev                 # starts API, web, admin, worker
```

The API runs on `http://localhost:3001`, web on `http://localhost:3000`, admin on `http://localhost:3002`.

OpenAPI docs (when running): `http://localhost:3001/api/docs`

## Project structure

```
apps/
  api/          NestJS 11 REST API (port 3001)
  admin/        Next.js 15 admin console (port 3002)
  web/          Next.js 15 public & account pages (port 3000)
  docs/         Documentation site
packages/
  auth/         Password hashing, TOTP MFA, encryption
  config/       Shared env validation
  database/     Prisma schema, migrations, seeds
  feature-flags/ Feature flag evaluation
  i18n/         Translation files (12 locales)
  shared/       Permissions, money, fiscal year, structure types
  ui/           React components, API client
tooling/        ESLint, Prettier, TypeScript configs
```

## Coding standards

- **TypeScript strict mode** — no `any`, no `as` casts except for Zod-inferred types
- **Money** — stored as BigInt minor units in DB, whole numbers in JSON
- **i18n** — all user-facing text in `packages/i18n/locales/{locale}.json`; English and Hindi must be complete. Add keys to `en.json` first
- **Multi-tenant** — never pass `tenantId` from a request. Use `common/prisma/tenant-scope.ts` to inject it
- **Permissions** — add new ones only in `packages/shared/src/permissions.ts`
- **Structure** — custom fields and forms defined through the structure engine, not hardcoded

## Testing

```bash
pnpm run test                # all tests
pnpm run test -- --filter=api   # only API tests
pnpm run test -- --filter=web   # only web tests
```

### End-to-end tests

E2E tests need `TEST_DATABASE_URL` with `test` in the database name (they wipe it):

```bash
export TEST_DATABASE_URL="postgresql://localhost:5432/vf_test"
pnpm run test -- --filter=api   # includes e2e tests
```

## Database migrations

```bash
pnpm run db:migrate:deploy   # apply pending migrations
pnpm run db:seed             # re-seed
```

Migrations live in `packages/database/prisma/migrations/`. Always use Prisma Migrate, never handwritten DDL. After adding tables, call `CALL install_tenant_checks();`.

## Branching

- `feat/*` for features
- `fix/*` for bug fixes
- `chore/*` for maintenance
- Conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:`

## Building for production

```bash
pnpm run build               # builds all packages and apps
pnpm run typecheck           # TypeScript type check
pnpm run lint                # ESLint
pnpm run format              # Prettier
```

## Backup

See `scripts/README.md` for backup/restore procedures.

## API reference

OpenAPI docs are auto-generated at `/api/docs` on the API server. The API lives under `/api/v1/`. Key endpoints:

| Path | Purpose |
|---|---|
| `POST /api/v1/auth/login` | Login with email + password |
| `POST /api/v1/auth/register` | Register a new user |
| `GET /api/v1/field/:type` | Custom structure records |
| `POST /api/v1/field/:type` | Create custom structure record |

For full details, run the API and visit `/api/docs`.