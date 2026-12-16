# Roadmap

## 0–1 · Foundation and working atlas

The initial release should install from a lockfile, render without a database, support the directory without WebGL, select real buildings and show dated place records with stable links. Review spatial, editorial, SQL and browser tests. See [PROGRESS.md](PROGRESS.md) for evidence.

## 2 · Complete one landmark

The local pool walkthrough, browser bookmarks and text review tools are available. Follow the [walkthrough](README.md#try-the-pool-and-the-archive) and read the [model limitations](POOL_MODEL.md). Public intake, production accounts, verified reconstruction and archival exports remain open.

Start at Roy Jenkins Pool. A reader should move from the 1930 image to its mapped location and current record, submit a memory with an optional approximate date, choose attribution, and see only approved contributions. An editor should be able to correct a date with evidence while retaining prior versions. Require role tests, private storage, validation, moderation, abuse controls, deletion and a rights review before opening submissions.

Independent assignments after agreeing the export schema:

| Owner | Scope | Acceptance |
|---|---|---|
| Archival researcher | R01 in [the gap register](DATA_SOURCES.md) | Deliver a staged claims batch for opening, closures and renovations, source locators, rights and any unresolved conflicts. |
| Geospatial researcher | R02 and R05 | Return control points, source dates, transformation, positional errors and one reviewed historical polygon with a comparison to G01. |
| Architectural modeler | Pool site only | Produce a scaled GLB and simplified variant, origin manifest, evidence references and a visual alignment check against the mapped basins. |
| Backend engineer | Subsequent migrations and private export | Test claim revision, editor roles, denied public access and deterministic export to the temporal catalog. |
| Community engineer | Accessible pool submission and review | Demonstrate a queued memory with date optional, edit history, explicit consent and no public read before approval. |

## 3–6 · Expand with evidence

3. Verify Village units, signs, entrances and occupancy windows. Publish a first block with sourced tenant changes and explicit vacancies. Show future statuses and dates only when verified.
4. Add registered shoreline, road, construction and demolition versions. Test moving time forward and backward. Make gaps and presentation-only interpolation explicit.
5. Extend moderated memories and corrections to additional places. Introduce rich story editing, saved items, uploads, replies and private notification preferences.
6. Introduce dated news, verified events and opt-in delivery. Consider historical walks, lost buildings, comparison photos and archive-grounded research tools once coverage warrants them.
