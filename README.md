# The Davis Islands Project

A local historical atlas, neighborhood directory and independent publication for Davis Islands, Tampa. Start with [PROGRESS.md](PROGRESS.md) for the working features and known limits.

## Run locally

Use Node 24 (see `.nvmrc`) with npm. Python 3.9+ is only required for intake and geographic processing. The website needs no credentials or running database.

```sh
npm ci
npm run dev -- --port 3030
```

Open [the homepage](http://127.0.0.1:3030/). Try [the island](http://127.0.0.1:3030/explore), [the Village](http://127.0.0.1:3030/village) and [the approximate Young plan](http://127.0.0.1:3030/explore?year=1927). Drag to orbit, Shift-drag to pan, scroll to zoom or use two fingers on a touchscreen. Select a building, choose a year and copy the link. The [directory](http://127.0.0.1:3030/places) works without WebGL. Canonical links use the intended domain by default. See [.env.example](.env.example) for overrides.

## Try a catalog record

Start with [Bay Isle](http://127.0.0.1:3030/archive/7769). Choose **View in 1952**, browse the dated photographs, then open the full place record to compare attributions. The [archive](http://127.0.0.1:3030/archive) filters, sorts and enlarges library-hosted prints. Save a photograph, place or story to [Saved items](http://127.0.0.1:3030/saved) in this browser. The modern [pool model](POOL_MODEL.md) remains illustrative.

Use **Past** in [The Village](http://127.0.0.1:3030/village) to select an observation year. The [business register](http://127.0.0.1:3030/village/records) includes undated entries. Search for a business name or research ID to jump to its record. Compare [hotel accounts](http://127.0.0.1:3030/stories/two-hotel-sites) or browse [sources](http://127.0.0.1:3030/sources) without loading the map.

## Catalog updates

Read [the intake review](INTAKE_REVIEW.md) before changing the selection. Keep `research/` read-only during site work. The [compiler](scripts/compile-catalog.mjs) runs before development, type checking, unit tests and builds. After an approved research update, rerun `npm run catalog` if the development server is already running. Generated files are ignored. Use `clm-` references for statements and `cfl-` references for disputes. Keep unreviewed historical narratives out of page copy. The build runs [evidence tests](tests/evidence.test.ts) before Next.js.

## Try local editorial review

1. In the development server, open [Share a memory](http://127.0.0.1:3030/community?place=roy-jenkins-pool). Use a non-sensitive example. A display name and date are optional. You can edit or withdraw your contributions in the same browser. Clearing cookies removes your access.
2. In a separate interactive terminal at the project root, run `npm run editor:key`. It creates or reads the private local key. Keep the key out of chat, screenshots and Git.
3. Open [Editorial review](http://127.0.0.1:3030/admin) in a private browser window. Sign in, review consent and attribution, then publish or decline the memory. Check the [place record](http://127.0.0.1:3030/places/roy-jenkins-pool#memories). A later edit returns a memory to review. Withdrawal deletes its stored versions.
4. Corrections are always private. Under **Key dates**, an editor can save a private proposal with a citation and reason. Historical changes require a reviewed catalog claim. The public response omits revisions and corrections.

This preview stores a SQLite database and private key under the ignored `.local/community/` folder. It runs only on this computer: in the development server, or in a build started here with `DIP_LOCAL_REVIEW=1`, which is how the browser tests run it. A hosted site has none of it. There `/community`, `/admin` and `/api/community` answer 404, the store is never opened, and no page links to them, even if the switch is set on the host by mistake (`src/community/edition.ts`). Do not expose the development server, local storage or editor key to the public.

## Verify

```sh
npm run typecheck
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite starts a temporary production server on 3131 with an isolated review database and a random editor key, and a second on 3132 started as a host starts it, which `tests/browser/production.spec.ts` checks is closed. Each serves its own copy of `.next`, made as it starts (`.next-fixture` and `.next-hosted`), so neither answers with a page the other regenerated. `TEST_PORT` moves both, so two checkouts can run the suite at once. Use `CHROME_CHANNEL=chrome npm run test:e2e` with installed Chrome or supply `TEST_URL` for an existing local test instance. The latter skips review writes. Run `npm run start` to serve a production build manually. For disposable PostGIS setup and SQL tests see [DATA_MODEL.md](DATA_MODEL.md). CI uses an isolated service.

## Find your way around

- [Product](PRODUCT.md), [design](DESIGN.md), [roadmap](ROADMAP.md) and [working agreement](AGENTS.md)
- [Architecture](ARCHITECTURE.md), [decisions](DECISIONS.md) and [schema](DATA_MODEL.md)
- [Research handoff](RESEARCH.md) and [source register](DATA_SOURCES.md)

Work on feature branches from main. Review the changes, run the checks and merge a focused set at a time. Keep private submissions, original research and heavy assets outside Git. No deployment is configured.

## Rights

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supply the map geometry. The adapted [atlas dataset](public/atlas.json) is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Burgert Brothers photographs are courtesy of the Tampa-Hillsborough County Public Library System. Retain the exact per-image credits and consult the [source register](DATA_SOURCES.md) before reuse.

## Parallel research

Use [Belfiore/thedavisislandsproject.com](https://github.com/Belfiore/thedavisislandsproject.com) as the shared repository. Start each independent contribution from the latest main on a branch such as `research/pool-opening`. Pick an open question in [the gap register](DATA_SOURCES.md). Read [RESEARCH.md](RESEARCH.md) before collecting material. Put source citations, limitations and rights notes in a focused pull request. Keep raw files, resident information and restricted evidence in private storage. Reviewers can use the offline staging tool without changing the website.
