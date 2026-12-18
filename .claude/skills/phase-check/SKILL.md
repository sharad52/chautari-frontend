---
name: phase-check
description: "Run Chautari's quality gate after each phase or before any commit: lint, typecheck, unit tests, build and (from phase 4) Playwright, through WSL Node, then commit with safe.directory and stop for review. Use when finishing a phase from docs/plan.md, before committing, or when asked to check everything."
---

# Phase check

`docs/plan.md` section 6 says: after each phase, run every check, commit, then
**stop** and wait for the user before starting the next phase.

## Where to run npm

The repo lives in WSL (`\\wsl.localhost\Ubuntu\...`). Run npm **inside WSL**,
not with Windows Node across the share (slow, and Vitest 5 needs Node ≥ 24.15):

```sh
wsl.exe -d Ubuntu --cd /home/sharad/PERSONAL__/Chautari/chautari-frontend -- bash -lc 'npm run lint'
```

`bash -lc` loads the login profile so nvm's Node is on the PATH. If `node` is
not found, stop and ask the user to install Node 24 LTS in WSL. Do not
install it yourself without asking.

## The checks, in order

Stop at the first failure, fix the cause, then run the list again from the top.

1. `npm run lint`: ESLint 10 flat config. `next build` does **not** lint.
2. `npm run typecheck`: `tsc --noEmit`.
3. `npm test`: Vitest, run once (not watch mode).
4. `npm run build`: production build.
5. `npm run e2e`: Playwright, from phase 4 on.

Never disable a lint rule, add `@ts-ignore` / `@ts-expect-error`, or skip a
test to get a green run. If a rule is wrong for a case, say so and ask.

## Commit

Git on Windows reports "dubious ownership" for this repo. Do not change the
user's global git config; pass the option per command:

```sh
git -c safe.directory='*' status
git -c safe.directory='*' add -A
git -c safe.directory='*' commit -m "Phase N: <what it adds>"
```

Or run git through `wsl.exe` like npm, where ownership matches.

- One commit per phase. The message says what the phase adds.
- Never commit `.env` or `.env.local`; only `.env.example`.
- Push only if the user asked to.

## Report and stop

Tell the user: which phase is done, what each check printed (pass/fail and any
warnings), the commit hash, anything left open, and what the next phase will
do. Then wait for their go-ahead.
