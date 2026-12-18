# Chautari frontend: notes for coding agents

Read `docs/plan.md` first. The project skills in `.claude/skills/` hold the rules
for pages, components, the API layer, design tokens, tests and the phase check.

- Run npm inside WSL with Node 24 (`nvm use 24`), not with Windows Node across the share.
- Checks before any commit: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- Colors only from the `@theme` tokens in `src/app/globals.css`; run `npm run contrast` after changing one.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
