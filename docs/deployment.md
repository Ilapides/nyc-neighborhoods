# Deployment

## MVP hosting

Deploy `apps/web` (a standard Next.js app) to **Vercel**: zero-config for
Next.js, generous free tier, automatic preview deployments per PR, no
infrastructure to operate. This is a static-leaning app (no server-side
secrets, no database) so any static/Next-compatible host would work — Vercel
is chosen for lowest operational overhead for a solo maintainer, not for any
Next-specific server feature we depend on. Revisit only if cost or a
concrete platform limitation appears; no premature multi-cloud abstraction.

## CI/CD

GitHub Actions (`.github/workflows/ci.yml`) on every push/PR:
install → lint → typecheck → unit tests → `data:validate` → production
build → Playwright smoke tests. No deploy step is automated in MVP; Vercel's
own GitHub integration handles preview/production deploys on push once the
repo is connected (a one-time, outside-of-code setup step for the
maintainer, not something CI needs to orchestrate).

## Environments

No secret environment variables are required for MVP (no API keys — ADR
0002). Any future variables (e.g. a real analytics endpoint) must be
documented in `.env.example` when introduced; none exist yet.
