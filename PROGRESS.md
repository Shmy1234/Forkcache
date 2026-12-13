# Forkcache progress

## Current state, 13 December 2026

- Released v0.1.0 on `main`. Engine and CLI are unchanged. Linux verify passed. Windows Debug hit MSVC span assertions. Release passed 29 tests and both CLI checks.
- Branch `redesign/site` adds the Next.js 16 replay explorer in `site/` with Better Auth, Neon/Postgres via Drizzle, a 12-run seeded library from `build/Release/forkcache_sim.exe`, guest and personal workspaces, Replays, Trace compare, Budgets, Install and CLI, a grounded eviction copilot, river-delta fog scenery, and CI in `.github/workflows/site.yml`.
- Local site gate passes: ESLint, TypeScript, Vitest (3/3), production build, Playwright + axe (5/5, 0 serious/critical), Lighthouse home 96/100 (performance/accessibility), and 8 desktop/phone light/dark screenshots in `site/docs/screenshots/`.
- Run `./verify --fast` before each commit and `./verify --full` before a pull request.
- Older session notes were removed to keep this file short. Read them with `git log -p -- PROGRESS.md`.

## Next

- Owner handles merge and release. Configure Neon/OpenAI/OAuth/Turnstile/Resend secrets at deploy time.
