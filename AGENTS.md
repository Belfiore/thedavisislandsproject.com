# Working agreement

Build one Next.js App Router project with strict TypeScript, React, CSS, and an optional client-only renderer. Keep accessible public content independent of WebGL. Use Newsreader, DM Sans, warm ivory, forest green and muted terracotta. Test at desktop and phone sizes. Keep the homepage illustration separate from the spatial record.

Exchange coordinates as GeoJSON WGS84 [longitude, latitude]. Use a fixed metric scene origin [-82.458, 27.922], x east, y up, z south. Treat intervals as inclusive start and exclusive end. Store precision separately. Keep the place, building, building version, unit, business and occupancy distinct. Use stable IDs, cite sources, preserve conflicting evidence and document gaps. Never backdate current geometry. Test fixtures stay under tests.

Only publish reviewed, rights-cleared records. Keep source dumps, credentials, private information, original art and large models out of Git. Stage imports outside the public site. Use local, disposable databases for tests. No production connections or public deployment without owner approval.

Work from main, isolate substantial independent changes on feature branches and worktrees. Agree on interfaces and file boundaries before parallel work. Review changes before integrating, update PROGRESS.md, and commit in focused batches. Run npm run typecheck, npm test, npm run build and npm run test:e2e for integrated changes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
