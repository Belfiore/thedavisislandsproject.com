# After 1945 Island Stories

Notes for the pull request that publishes Davis Islands after 1945 as a series. Nothing under `research/` was edited. That folder is checksum-tracked. New source notes for this series live in `src/content/after-1945.ts`. Existing catalog ids are reused where the repo already had them.

## Stories

Series: `/stories/after-1945`

| Chapter | Path |
| --- | --- |
| The island fills up after the war | `/stories/after-1945/the-island-fills-up` |
| The golf course that became a neighborhood | `/stories/after-1945/golf-course-to-houses` |
| The Country Club after the club | `/stories/after-1945/country-club-after-the-club` |
| Berkeley Prep in a hotel | `/stories/after-1945/berkeley-prep-in-a-hotel` |
| The Islands Club at the Palmerin | `/stories/after-1945/islands-club-at-the-palmerin` |
| The Venetian Apartments and the second bridge | `/stories/after-1945/venetian-and-the-second-bridge` |
| The Cat Man of Seddon Channel | `/stories/after-1945/the-cat-man` |
| Four wrestlers down in the bay | `/stories/after-1945/wrestlers-in-the-bay` |
| The plane that hit a house on East Davis | `/stories/after-1945/plane-into-a-house` |
| City Council turns down a hotel at the Mirasol | `/stories/after-1945/mirasol-hotel-vote` |

The Islands Club chapter was added because the Palmerin page is well sourced and the club is part of island life after the hotels closed. The 1963 axe death at 51 Albemarle is not included.

## Videos

Linked, not downloaded:

- Betty Skelton Day, July 11, 1948, Florida Memory: https://floridamemory.com/items/show/232397
- YouTube excerpt of the same film: https://www.youtube.com/watch?v=7gAIx_k2Gx0
- Extreme Makeover Home Edition, Davis Island, 2007: https://www.youtube.com/watch?v=-tHTEbdxzuE

Flower of Tampa (1958) is linked only as an unconfirmed lead. The series does not present it as footage of Davis Islands.

## Photographs

Shown from the library, with credit: `ast-9527`, `ast-9520`, `ast-9518`, `ast-9519`, `ast-9320`, `ast-9511`. Old Tampa Photos images are linked, not copied.

## Overlap with open pull requests

PR #54 (After the Boom) and PR #56 (Stories navigation) both touch Stories pages. This branch started from main and did not start from either pull request. Files that would conflict if those branches merge first:

- `PROGRESS.md`
- `src/app/stories/page.tsx`
- `src/app/sitemap.ts`
- `src/components/header.tsx`
- `src/resident-stories/entities.ts`
- `src/components/resident-stories/research-links.tsx`
- `tests/browser/creation.spec.ts` (the Creation card locator now has to ignore the second series card)

PR #54 also adds a second series card on `/stories`. PR #56 rewrites `/stories` and adds `/stories/island`. Neither pull request was modified.

`tests/browser/creation.spec.ts` is listed because the Creation card locator now filters by heading. PR #54 already made that same locator change. PR #56 also edits that file.

## Left unsettled

- Distance of the 1975 crash: 200 yards (Wikipedia) and 300 yards (Idol).
- Co-pilot surname in 2006: Lauder and Launder.
- Country Club last name: Davis Memorial Building and Davis Municipal Building.
- Fire Station No. 17 opening: 1958 in Kite-Powell’s 1950s essay, April 1959 in the catalog.
- First permanent bridge year: 1928 and 1929 (`cfl-9501`).
- Mirasol apartment count: 58 and 59.
- Mirasol vote: one news source.
- Golf course civil rights theory: recorded as unsupported.
- Flower of Tampa: full film not watched.
- USF moving-image holdings were not checked.
