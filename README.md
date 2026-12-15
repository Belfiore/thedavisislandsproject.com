# The Davis Islands Project

A local historical atlas, neighborhood directory and independent publication for Davis Islands, Tampa. This repository contains the working first milestone. Start with [PROGRESS.md](PROGRESS.md) for the scope and known limits.

## Run locally

Use Node 24 (see `.nvmrc`) with npm. Python 3.9+ is only required for intake and geographic processing. The website needs no credentials or running database.

```sh
npm ci
npm run dev -- --port 3030
```

Open [the homepage](http://127.0.0.1:3030/). Try [the island](http://127.0.0.1:3030/explore), [the Village](http://127.0.0.1:3030/village) and [the pool in 1930](http://127.0.0.1:3030/explore?place=roy-jenkins-pool&year=1930). Drag to orbit, Shift-drag to pan, scroll to zoom or use two fingers on a touchscreen. Select a building, choose a year and copy the link. The [directory](http://127.0.0.1:3030/places) works without WebGL. Canonical links use the intended domain by default. See [.env.example](.env.example) for overrides.

## Verify

```sh
npm run typecheck
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite starts a temporary production server on 3131. Use `CHROME_CHANNEL=chrome npm run test:e2e` with installed Chrome or supply `TEST_URL` for an existing local test instance. Run `npm run start` to serve a production build manually. For disposable PostGIS setup and SQL tests see [DATA_MODEL.md](DATA_MODEL.md). CI uses an isolated service.

## Find your way around

- [Product](PRODUCT.md), [design](DESIGN.md), [roadmap](ROADMAP.md) and [working agreement](AGENTS.md)
- [Architecture](ARCHITECTURE.md), [decisions](DECISIONS.md) and [schema](DATA_MODEL.md)
- [Research handoff](RESEARCH.md) and [source register](DATA_SOURCES.md)

Work on feature branches from main. Review the changes, run the checks and merge a focused set at a time. Keep private submissions, original research and heavy assets outside Git. No deployment is configured.

## Rights

[OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supply the map geometry. The adapted [atlas dataset](public/atlas.json) is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Burgert Brothers photographs are courtesy of the Tampa-Hillsborough County Public Library System. Retain the exact per-image credits and consult the [source register](DATA_SOURCES.md) before reuse.

## Parallel research

Use [Belfiore/thedavisislandsproject.com](https://github.com/Belfiore/thedavisislandsproject.com) as the shared repository. Start each independent contribution from the latest main on a branch such as `research/pool-opening`. Pick an open question in [the gap register](DATA_SOURCES.md). Read [RESEARCH.md](RESEARCH.md) before collecting material. Put source citations, limitations and rights notes in a focused pull request. Keep raw files, resident information and restricted evidence in private storage. Reviewers can use the offline staging tool without changing the website.
