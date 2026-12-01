<!-- Written by Euron Code after each task. It is rewritten automatically: put your own rules in
     another file in .euron/rules/. -->

# Learned in this project

- Tests: `pnpm run test 2>&1` works here (passed 4x, last 2026-12-01). Use it to verify changes.
- Tests: `pnpm run test 2>&1 | tail -20` works here (passed 3x, last 2026-11-30). Use it to verify changes.
- Lint / type check: `cd /Users/bipin/Desktop/Vashundhara_Foundation && npx tsc --project apps/api/tsconfig.json --noEmit 2>&1 | head -50` works here (passed 1x, last 2026-12-01). Use it to verify changes.
- Lint / type check: `cd /Users/bipin/Desktop/Vashundhara_Foundation/apps/api && npx tsc --noEmit --pretty 2>&1 | grep -E "(monitoring\.servi…` works here (passed 1x, last 2026-12-01). Use it to verify changes.
- Build: `pnpm run build 2>&1` works here (passed 2x, last 2026-12-01). Use it to verify changes.
- Build: `pnpm run build 2>&1 | tail -20` works here (passed 2x, last 2026-12-01). Use it to verify changes.

## Security (from .euron/security/assessment.md)
- This code base has had: hard-coded password or secret (SEC004). Move the value to an environment variable or secret manager; never commit real credentials. Do not add more; fix the existing ones when you touch those files.
- This code base has had: html inserted without escaping (xss) (SEC050). Render text, or sanitise the HTML (DOMPurify / bleach) before inserting it. Do not add more; fix the existing ones when you touch those files.
- This code base has had: weak hash (md5/sha-1) (SEC060). Use SHA-256 for integrity and bcrypt/argon2/scrypt for passwords. Do not add more; fix the existing ones when you touch those files.
