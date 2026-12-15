# Working agreement

Build one Next.js App Router project with strict TypeScript, React, CSS, and an optional client-only renderer. Keep accessible public content independent of WebGL. Use Newsreader, DM Sans, warm ivory, deep teal and muted terracotta. Test at desktop and phone sizes. Keep the homepage illustration separate from the spatial record.

Exchange coordinates as GeoJSON WGS84 [longitude, latitude]. Use a fixed metric scene origin [-82.458, 27.922], x east, y up, z south. Treat intervals as inclusive start and exclusive end. Store precision separately. Keep the place, building, building version, unit, business and occupancy distinct. Use stable IDs, cite sources, preserve conflicting evidence and document gaps. Never backdate current geometry. Test fixtures stay under tests.

Only publish reviewed, rights-cleared records. Keep source dumps, credentials, private information, original art and large models out of Git. Stage imports outside the public site. Use local, disposable databases for tests. No production connections or public deployment without owner approval.

Work from main, isolate substantial independent changes on feature branches and worktrees. Agree on interfaces and file boundaries before parallel work. Review changes before integrating, update PROGRESS.md, and commit in focused batches. Run npm run typecheck, npm test, npm run build and npm run test:e2e for integrated changes.
