# Vashundhara_Foundation

<!-- Written by Euron Code project setup. Run /init to let the model fill in the details. -->

Stack: Node.js + TypeScript

## Commands
- `pnpm run dev`
- `pnpm run build`
- `pnpm run test`
- `pnpm run lint`
- `pnpm run typecheck`
- `pnpm run format`

## Layout
```
.github/  (1 files)
apps/  (201 files)
  admin/
  api/
  docs/
  web/
architecture/  (1 files)
docker/  (3 files)
k8s/  (19 files)
packages/  (65 files)
  auth/
  config/
  database/
  feature-flags/
  i18n/
  shared/
  ui/
tooling/  (2 files)
CLAUDE.md
package.json
pnpm-lock.yaml
pnpm-workspace.yaml
README.md
tsconfig.base.json
turbo.json
...
```

Entry points: apps/api/src/main.ts, packages/auth/src/index.ts, packages/config/src/index.ts, packages/database/src/index.ts, packages/feature-flags/src/index.ts, packages/i18n/src/index.ts, packages/shared/src/index.ts, packages/ui/src/index.ts

## Conventions
- (add the conventions of this project here)
