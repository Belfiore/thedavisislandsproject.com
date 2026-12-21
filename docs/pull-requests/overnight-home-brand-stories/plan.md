# Homepage, Stories and branding: plan

Branch `claude/overnight-home-brand-stories`, from `origin/main` at `55479ce` (21 December 2026).

## Baseline, before any change

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm test` | 308 of 308 passed |
| `npm run build` | Passed. `/`, `/stories`, `/branding` and `/about` are static; `/stories/residents` is dynamic |
| `npm run test:e2e` | Run at the end on this branch; see the pull request |

The project's Playwright (1.66) expects Chromium build 1259 and this container has build 1243, so browser checks run against `/opt/pw-browsers/chromium` through a wrapper config, as on earlier branches. Images from archive.org, Digital Commonwealth and some library hosts are refused by this session's network, so those pictures show their fallbacks in screenshots.

Before screenshots at 1440 and 390 px: `screenshots/before-*.jpg` (long pages cropped to their opening screens).

## Open pull requests that touch the same files

- 54 (`cursor/interwar-1927-1945-story-pack-3bb1`) adds a second series card to `src/app/stories/page.tsx`, series results to the header's search, and series pages to the sitemap. This branch moves the Island Stories list from `/stories` to `/stories/island` and moves the header's navigation into its own component, leaving the search code where it is. Whoever merges second moves `<InterwarCard />` to `/stories/island` (and, if wanted, beside the Creation card on the landing page).
- 52 and 55 edit `/about`. This branch adds one link to `/about`; the conflict, if any, is small.

## Problems found

1. `/branding` opens with the project's modern logo kit. The historical exhibition, which the page was first meant for, starts two thirds of the way down as "Part two". Every section carries a "Modern identity" or "Historical sources" badge to tell them apart.
2. `/stories` is the Island Stories list with two tabs above it. There is no page that explains that Stories holds two different collections. The tabs are 48 px tall and sit far apart at the left of a full-width rule.
3. The header lists eleven links with no grouping. Stories has no route to Resident Stories from the header.
4. Below the hero, the homepage goes straight into Island Stories. Nothing says what the project is, and the map, property values and storms are not offered as starting points. Without Resident Stories services the homepage shows no trace of Resident Stories.
5. The footer is one row: logo, "About the project", "Sources" and the OpenStreetMap credit. It offers no way round the site.
6. Copy: several metadata descriptions and intros lean on phrases such as "a living atlas" and "the people behind". Logged and reviewed in `writing-review.md`.

## Decisions

- **Historical branding stays at `/branding`.** It becomes the *Selling the Dream* exhibition alone, with a direct title and introduction, the rooftop sign given its own place in "The brand in the street", and a link across to the project's identity. The modern identity moves to **`/about/branding`**, "The Project's Visual Identity", rewritten to explain where each part comes from (documented source, the founder's named influence, modern design) and keeping every download.
- **Old fragments.** `/branding#logos`, `#colour`, `#icons`, `#usage`, `#downloads` and `#origins` cannot be redirected by the server, because the fragment never reaches it. A small client script on `/branding` replaces the address with `/about/branding#…` for exactly those six fragments, and does nothing otherwise. `/about/branding` never redirects, so there is no loop. A visible link at the top of `/branding` covers readers without scripts.
- **Stories.** `/stories` becomes the landing page for two collections. Island Stories move to **`/stories/island`** ("island" is not a story slug: the thirteen slugs and the static folders `creation-1924-1926`, `residents` and `write` were checked). Story addresses `/stories/[slug]` do not change. `/stories?tab=residents` still redirects. The collection pages share a compact switch: a link back to Stories and two adjacent links, the current one filled, marked with a tick and `aria-current="page"`.
- **Header.** Stories becomes a disclosure button with a panel of three ordinary links (Stories, Island Stories, Resident Stories), opened by click, Enter or Space, closed by Escape, an outside click, focus leaving the group or a route change. No menu roles, no hover. In the phone menu the three links are shown expanded under one group, with no extra tap.
- **Homepage.** Order after the untouched hero: About the project; four entry cards (3D Map, Stories, Property Values, Storms); Island Stories; Resident Stories; Iconic Places & Lost Landmarks; The Village; Storms; the local-edition invitation. "Real Estate" is not used as a label: the site has county values, recorded sales and an address lookup at `/values`, and historic houses at `/houses`, but no listings or market service, so the card says **Property Values** and links to `/values`.
- **Resident Stories on the homepage when the service is off.** Before, the section disappeared. Now it shows a short description of the collection and a link to `/stories/residents`, which already has its own invitation for that case. No story is invented, and nothing unpublished is read.
- **Footer.** Brand and one sentence; Explore; Stories and archive; The project; the OpenStreetMap credit and the local-only "Share a memory". Only existing routes.

## Milestones

1. Inspection, baseline and this plan.
2. Branding split, fragments, rooftop sign.
3. Stories landing, `/stories/island`, the switch and the header group.
4. Homepage and footer.
5. Editorial review.
6. Responsive, accessibility and visual pass.
7. Tests, screenshots, PROGRESS.md and the pull request.
