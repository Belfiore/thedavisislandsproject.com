# Claude Code Prompt: `/stories` — Creation & Land Boom Chapter Series (1924–1926)

Use this prompt in **Claude Code (Opus 5.5, High)** on `Belfiore/thedavisislandsproject.com` once `research/creation-story-pack-99xx` is merged to `main` (and after the Saturday weekly allowance reset).

```text
Work in Belfiore/thedavisislandsproject.com. Pull origin/main first. Create a clean branch `claude/creation-story-series` from `origin/main`, open a PR, and do not merge or deploy. Do NOT edit anything under `research/`.

You are a principal product designer and senior front-end engineer. Build the 1924–1926 Creation & Land Boom chapter series inside the existing `/stories` experience (`src/content/stories.ts`, `src/components/story.tsx`, and the shared photo lightbox). Keep the interface calm, editorial, and uncluttered: let the archival photographs, primary quotes, and dates lead; use progressive disclosure (expandable source drawers, myth-vs-record pills) only where a curious reader wants deeper evidence.

Read these verified research files before writing code:
- `research/stories/creation-1924-1926/README.md` (six-chapter narrative draft, claim footnotes, timeline, and chapter outline)
- `research/stories/creation-1924-1926/catalog/sources.json` (`src-9901`..`src-9910`)
- `research/stories/creation-1924-1926/catalog/assets.json` (`ast-9901`..`ast-9908`, all verified HTTP 200, Public Domain / CC BY)
- `research/stories/creation-1924-1926/catalog/claims.json` (`clm-9901`..`clm-9930`)
- `research/stories/creation-1924-1926/catalog/events.json` (`evt-9901`..`evt-9910`)
- `research/reports/conflicts.md` (especially `cfl-0001`, `cfl-0003`..`0012`, `cfl-9901`..`9903`)

## Design & Content Requirements

1. SIX-CHAPTER SERIES INTEGRATED INTO `/stories`
- Present the 1924–1926 Creation & Land Boom pack as a cohesive six-chapter series accessible from `/stories` (e.g. a featured series card at the top of `/stories` leading to `/stories/creation-1924-1926` with clean chapter navigation, or six linked chapters with a calm top progress rail and prev/next chapter links).
- Chapters:
  1. Two Muddy Islands (Before October 1924) — lead with NARA pre-dredging aerials `ast-9901` and `ast-9902`.
  2. The Promoter and the Machine (Summer to Fall 1924) — D. P. Davis, Northern Dredge & Dock, Hampton & Adams.
  3. Raising an Island From the Bay (1924 to 1927) — north-to-south dredging, 7-ft bulkhead, and an uncluttered Acreage Comparison card (113–130 ac natural -> 800 ac *Hurst* -> 825 ac Covington -> 852 ac 1927 Young GIS -> 862 ac modern OSM -> unverified 875 ac).
  4. Three Hours on Franklin Street (October 4, 1924) — fixed-price two-lot-limit sale, $1,683,582 contract face value ($32.7M in 2026 dollars) on 20% down executory notes.
  5. Stucco, Arches, and a Bridge (1925 to 1926) — surviving landmarks (`ast-9903`..`ast-9907`), 64 permits in 1925 vs. 14 in 1926, abandoned Davis Arms, De Leon wooden bridge to 1928 Davis Islands Bridge.
  6. One-Third Built, and Gone at Sea (1926 to 1928) — Stone & Webster's $2.5M takeover and $9M completion, RMS *Majestic* (`ast-9908`) with conflicting accounts kept side by side, 1927 receivership, and the 1926/1928 hurricane backdrop.

2. EVIDENCE DISCIPLINE & CALM PROGRESSIVE DISCLOSURE
- Every factual claim must match `research/stories/creation-1924-1926/catalog/claims.json` and `README.md`. Never invent dates, quotes, or numbers.
- Include quiet, collapsible "Myth vs. Record" callouts where the evidence overturns local legend:
  - "Grassy Island and Depot Key" vs. "Big and Little Grassy Key" (`cfl-0001`)
  - Fixed-price sale vs. "auction" (the only real auction was the city's 1954 park sale)
  - Davis Islands Country Club vs. mainland Tampa Yacht & Country Club (`cfl-9901`)
  - Columbia Drive / Davis Islands Bridge vs. "Columbus Drive bridge" (`cfl-9902`)
  - 875 acres (unverified modern claim) vs. 800–862 acres across primary court and GIS records (`cfl-0007`)
- Keep conflicting accounts side by side on D. P. Davis's disappearance (`cfl-9903`) and the Bay Isle architect (`cfl-0012`).
- Add a clean collapsible "Sources & Evidence" drawer per chapter listing the exact `src-`, `clm-`, and `cfl-` IDs and rights credits for every photograph.

3. VISUALS & SHARED LIGHTBOX
- Wire every photograph through the site's shared full-screen lightbox component (object-fit contain, nothing cut off, mouse-follow zoom).
- Show exact creator, date, repository, and license credit beneath each photograph (Public Domain for NARA `ast-9901`, `ast-9902` and BnF `ast-9908`; CC BY / CC BY-SA attribution for `ast-9903`..`ast-9907`).
- Never copy external images into `public/`; use the verified URLs from `assets.json` or the existing site asset pipeline.

4. INTERACTIVE MASTER TIMELINE STRIP
- Include a compact, filterable 1860–1934 timeline drawer or chapter appendix sourced from `events.json` + existing `evt-0001..0032` / `evt-1201..1203`, showing each event's date precision and evidence class badge.

5. VOICE & QUALITY BAR
- Plain, warm, direct English. Short sentences. No em dashes. No hype words.
- Responsive across desktop (1440x900), tablet portrait, and phone portrait. Honor `prefers-reduced-motion`.
- Add unit tests for the chapter data/evidence integrity and Playwright browser tests for chapter navigation, Myth vs. Record disclosure, and lightbox opening. Run the full test suite. Images may not load in your sandbox; note that and do not loop on it. In the PR, include what changed, screenshots, and anything left unfinished.
```
