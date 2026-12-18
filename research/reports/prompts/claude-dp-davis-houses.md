# Claude Code Prompt: D.P. Davis Houses Map Layer & House Profiles

Use this prompt in **Claude Code (Opus 5.5, High)** on `Belfiore/thedavisislandsproject.com` once `research/dp-davis-houses-94xx` is merged to `main`.

```text
Start by fetching `origin` and creating a clean branch `claude/dp-davis-houses` from `origin/main` (verify `git status` is clean first). Do NOT modify anything under `research/`.

Read `research/datasets/dp-davis-houses/README.md`, `research/datasets/dp-davis-houses/dp-davis-houses.csv`, `research/datasets/dp-davis-houses/dp-davis-houses.geojson`, `research/datasets/dp-davis-houses/dp-davis-houses-media.csv`, `research/datasets/dp-davis-houses/dp-davis-program-timeline.csv`, and `research/stories/dp-davis-house-building-program.md`. Also inspect the existing publication-boundary compiler pattern in `scripts/compile-village.mjs` and `scripts/compile-village-media.mjs`.

Build the "D.P. Davis Houses" experience so visitors can see the documented D.P. Davis houses, and separately the Davis-era houses, on the map and explore each house's history, original cost, architect, status today (standing vs. demolished), and credited chronological photos:

1. Build-time publication compiler (`scripts/compile-dp-davis-houses.mjs`):
   - Project ONLY public fields from `research/datasets/dp-davis-houses/` into `src/content/dp-davis-houses-compiled.json` (and add a publication-boundary test verifying zero private/living-owner fields and zero broken/unverified URLs).
   - Preserve the three explicit evidence tiers (`tier1_documented_davis`, `tier2_davis_era_nrhp`, `tier3_davis_era_hcpa_unverified_builder`) and carry through the `tier_label` and `dp_davis_documented` fields. Only `dp_davis_documented = true` (Tier 1) may be labeled a D.P. Davis house. Tier 3 must always be labeled exactly "Davis-era house (builder not yet verified)" and never "D.P. Davis house".
   - Include each house's chronological credited media array from `dp-davis-houses-media.csv` (showing exact creator, repository, and license/credit; never copying binaries into `public/`).

2. Interactive Map Layer on `/explore` (and linked index at `/houses` or `/places/dp-davis-houses`):
   - Add a clean toggleable map layer (suggested title "D.P. Davis and Davis-era houses, 1924-1931") with clear visual distinction between:
     * Tier 1: D.P. Davis & Company/Executive Houses (6 houses, including Davis's own homes at 32 Aegean Ave and 116 W Davis Blvd)
     * Tier 2: NRHP-Documented Davis-Era Houses, 1925-1931 (14 houses)
     * Tier 3: "Davis-era houses (builder not yet verified)" (32 houses). These are NOT D.P. Davis houses. Show them in a visually distinct style (for example a different, muted symbol or outline), in their own legend entry with that exact label plus "unverified", off by default behind its own toggle, and never inside a count or heading of "D.P. Davis houses".
   - Visually distinguish Standing vs. Demolished (e.g. solid pin vs. hollow/outline pin with demolition year badge) so visitors immediately see what survives today vs. what was lost (including 2024-2025 post-Helene demolitions).
   - Clicking a marker opens a rich preview card (thumbnail photo with credit, year built, original cost, architect, standing/demolished status, and "Read house profile" link).

3. Program Overview & Per-House Profile Pages:
   - Overview page (`/houses`) featuring the narrative of D.P. Davis's house-building program, the interactive 1924-2025 timeline (`dp-davis-program-timeline.csv`), filterable table/grid by tier, architect, decade, and standing/demolished status, and clear source citations.
   - Per-house detail page (`/houses/[slug]`) showing: historic and current address, evidence tier badge using `tier_label` (Tier 3 badge must read "Davis-era house (builder not yet verified)"), original cost (with source), architect & builder, first historical owners/occupants, present status (with demolition date and permit number if demolished, plus open-conflict notes where applicable), chronological photo gallery with full credit and source links, and a "View on map" button jumping straight to that house on `/explore`.

4. Verification & PR:
   - Run `npm run typecheck`, `npm test`, `npm run build`, and browser tests; visually verify desktop and mobile views in the browser.
   - Commit cleanly on `claude/dp-davis-houses`, push, and open a PR. Do NOT merge without Seb's go-ahead.
```
