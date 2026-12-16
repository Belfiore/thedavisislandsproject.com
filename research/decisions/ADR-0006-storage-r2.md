# ADR-0006: Storage for large derived files (Cloudflare R2)

Date: 2026-12-15. Status: accepted (approved by Seb on 2026-12-15).

## Original approach
Charter storage guidance: large assets do not go into Git. Until now nothing large was stored anywhere; large originals were linked at their host archives.

## New approach
- Bucket: Cloudflare R2, private, named davis-islands-research, account seb@belfiore.io.
- Originals stay linked at their host archives (USF, HCPLC, NOAA, USGS, UFDC). R2 holds only derived large files that we make: georeferenced rasters, tiles, traced layers too large for Git, and working copies needed for processing when rights allow.
- The repo keeps research/storage/r2-manifest.json with one entry per object: key, size_bytes, sha256, rights_status, source_refs, derived_from, created_on.
- Credentials live only in the box environment (R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY). They are never written to the repo.
- Nothing under copyright that we may not copy goes into R2.

## Reason
Git cannot hold 700 MB map scans or derived tiles. A private bucket keeps derived work reproducible and checkable through hashes in the repo.

## Evidence
Seb's approval message of 2026-12-15. A read-only check on 2026-12-15 (head_bucket and a list) confirmed the bucket exists and is empty.

## Trade-offs
R2 has a free tier; usage beyond it is billed to Seb. The bot will not upload anything large without stating the size first. Private bucket means public site use needs a separate publishing decision.

## Reversibility
High. Objects can be re-derived from the linked originals; the manifest lists every key.
