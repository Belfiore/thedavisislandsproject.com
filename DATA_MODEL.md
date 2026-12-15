# Archive model

The first migration creates an empty, private `archive` schema. The website runs from reviewed files while research is staged separately. Run once as owner against a **fresh disposable local PostGIS database** with extension permissions.

```sh
psql "$TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f db/migrations/001_archive.sql -f db/smoke.sql
```

The second file checks spatial containment, interval boundaries, immutable evidence, row security, relocation and explicit vacancy in a rolled-back transaction. The migration is ordered and transactional. Rebuild a disposable database to repeat it. Add subsequent changes as new migrations.

## Relationships

- A stable UUID identifies each entity. A place survives changes to its title, slug, buildings or address. `place_claim` can locate evidence with a point. `place_building` links uses to physical structures over time.
- A parcel holds a sourced boundary. Several building versions can reference it. Each version describes one structure’s phase, optional footprint, dimensions, roof and model. Addresses can identify a parcel, a place or both. Cross-parcel buildings and parcel boundary revisions need a future junction table.
- A commercial unit belongs to one building. An occupancy joins it to one business or records an explicit vacancy. No occupancy evidence means unknown. Businesses can move or operate in several units. Development updates record source-backed changes of status separately.
- Each land, shoreline, road, canal or runway feature can have several geometries. Use EPSG:4326 with longitude first. Store accuracy in meters. Convert only at the renderer boundary using the shared origin in [AGENTS.md](AGENTS.md).
- Story and asset contexts link to any number of places and evidence periods. Original files stay in controlled storage. The database stores object keys, rights and checksums.

## Time and evidence

A claim links a specific assertion to a source, citation, confidence and optional observation date. `recorded_at` tracks ingestion. `valid_during` is a date window with inclusive lower and exclusive upper bounds. Null means unknown. One open bound is allowed. Preserve original wording and precision separately. A year or decade window for an event indicates uncertainty about its date. It does not establish a period of occupancy. A modern geometry observation cannot establish an earlier footprint.

For a candidate temporal query, join version rows to `claim` on `claim_id` and filter with `valid_during @> $1::date`. Resolve contradictory or superseded assertions and apply editorial review before display. Overlapping evidence is intentional. Append a correction with `supersedes` or an alternative with `conflicts_with` and add the corresponding new version. Triggers protect sources, claims and core version rows from ordinary edits and deletion. Administrative owners retain elevated privileges.

## Access and next migrations

All archive tables enable row-level security without client policies. The public role receives no schema access. Keep owner credentials out of the site. Introduce explicit editor and publication permissions, revision records for editorial text and a reviewed export before connecting the database. The [offline queue](RESEARCH.md) records submissions without granting them archive access.

Later migrations should link accounts to an authentication provider by UUID, isolate private profiles and moderated memories, and reference approved place claims for corrections, events and comments. Keep follows, notifications and deletion workflows private. These workflows are outside the initial schema.
