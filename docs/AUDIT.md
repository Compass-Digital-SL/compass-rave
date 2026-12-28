# acyncravers.lk — Audit

## Baseline 2026-12

Clean-baseline run of the full local suite (plan step 1.2.1). Nothing fixed here — this
section only records what passes and what fails. Fixes are step 1.2.2.

**Environment:** Windows 10 · Node v26.12.1 · npm 11.20.0 · local PostgreSQL on
`localhost:5432` (running) · Vercel intentionally skipped (local-only phase).

| Command | Result | Time | Notes |
|---|---|---|---|
| `npm ci` | ❌ fail | ~1000s then ~18s | Reproducible Windows file-lock (EPERM/EBUSY) on `node_modules/lightningcss-win32-x64-msvc/lightningcss.win32-x64-msvc.node`. `npm install` succeeds (809s), so deps resolve/install fine — only `ci`'s wipe-and-re-extract trips the lock. Lockfile still resolves from `repo.huaweicloud.com` (901 refs) — see step 1.3.2. |
| `npm run lint` | ✅ pass | >120s (cold) | eslint, no errors. |
| `npm run typecheck` | ✅ pass | 131s | `next typegen && tsc --noEmit`, no errors. |
| `npm test` | ⚠️ flaky | 337s / 233s | Run 1: exit 1 — 21 "Failed to start forks worker / Timeout waiting for worker to respond"; only 45/66 files, 305/621 tests ran (all that ran passed). Run 2: exit 0 — **66 files / 621 tests passed**. No real assertion failures; forks-pool worker-startup timeouts under load. |
| `npm run build` | ✅ pass | 129s | `next build`, 65 routes. See chunk sizes below. |
| `npm run test:e2e` | ❌ fail | 177s | Playwright `webServer` (`node e2e/start-server.mjs`) dies with `spawn npx ENOENT` (errno -4058) on Windows — it launches `npx next dev --port 3100` without the Windows `.cmd`/shell handling, so the dev server never starts and all E2E are blocked. Not a test-logic failure. |

**Verify** (`npm run lint && npm run typecheck && npm test && npm run build`): passes on a
green `npm test` run; the only caveat is the flaky vitest worker-startup timeout above.

_Re-verified 2026-12-28:_ `lint` ✅, `typecheck` ✅. `npm test` again hit the forks-pool
worker-startup flake (7 workers timed out; 59/66 files, **543/543 that ran passed**, no
assertion failures), which short-circuits the chained `&& build`. Run standalone, `npm test`
is green (66 files / 621) and `npm build` is green — the flake is load-related, not a code
defect (fix is step 1.2.2). Code unchanged since the baseline above.

_Verify re-run 2026-12-28 (chained):_ `npm run lint && npm run typecheck && npm test && npm run build`
exited **0** end-to-end — lint ✅, typecheck ✅, **66 files / 621 tests passed** (183.8s, no flake
this run), build ✅ (65 routes). Confirms the chain passes when the vitest worker-startup flake
does not trip; `test:e2e` and `npm ci` failures above are unchanged and remain for step 1.2.2.

### Largest client JS chunks (`.next/static/chunks`)

Next 16's build output no longer prints per-route First Load JS, so these are read from disk.
Names are build-hashed.

| # | Size | File |
|---|---|---|
| 1 | 223.7 kB | `3iz8_hoapa1o_.js` |
| 2 | 133.8 kB | `2r7ur97a3yhy8.js` |
| 3 | 110.0 kB | `0cz1d0mv5g_q7.js` |
| 4 | 104.5 kB | `1f1c83sdyj9s6.js` |
| 5 | 53.7 kB | `1bxh8jlxc5v6j.js` |

Total `.next/static/chunks`: ~1.5 MB.

### Failures to fix (step 1.2.2)

1. **`npm ci` — Windows file-lock on the lightningcss native binary.** Reproducible EPERM/EBUSY
   on `lightningcss.win32-x64-msvc.node`. Likely antivirus (Defender real-time scan) locking the
   freshly written `.node`, and/or a handle held during extraction. Candidate fixes: retry logic
   is not acceptable long-term — exclude the project from real-time scanning, or confirm it does
   not reproduce in CI (Linux). `npm install` is unaffected. Partly environmental; confirm on a
   clean/Linux runner before treating as a code defect.
2. **`npm test` — flaky vitest forks-pool worker startup.** 21 "Timeout waiting for worker to
   respond" on run 1, clean on run 2. Candidate fixes: cap `poolOptions.forks.maxForks`, raise
   the worker start timeout, or switch pool, so the suite is deterministic on this machine.
3. **`npm run test:e2e` — `spawn npx ENOENT` on Windows.** `e2e/start-server.mjs` spawns `npx`
   without `shell: true` / the `.cmd` resolution Windows needs. Candidate fix: spawn with
   `shell: true` (or invoke the local `next` binary directly) so the E2E dev server starts
   cross-platform.

> Not verified in this baseline (local-only phase): real Cloudinary uploads, PayHere sandbox,
> live SMS/email, and anything requiring the Vercel deployment.
