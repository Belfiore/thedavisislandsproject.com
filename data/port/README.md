# The port beyond Davis Islands

`port.json` is the atlas's picture of the water and land north and east of Davis Islands: Harbour
Island, the mainland and Hookers Point shores, the dredged ship channel from Hillsborough Bay up
Cut C, Cut D and Sparkman Channel to Ybor Channel, and the channel's lit marks. The atlas draws the
far shores from it and sails its illustrative ships in the channel (`src/atlas/port.ts`,
`src/atlas/far-shore.ts`, `src/atlas/life/shipping.ts`).

It is derived, small enough to publish, and in WGS84 [longitude, latitude]. `npm run catalog` runs
`scripts/compile-port.mjs`, which checks it and writes the ignored `public/port.json` that the page
fetches. **It is not for navigation.**

## Sources

Two NOAA electronic navigational chart (ENC) cells in S-57 format, downloaded from
<https://charts.noaa.gov/ENCs/> on 2026-12-21. The downloads are kept out of Git (`.local/port/`).

| Cell | Scale | Edition | Update | Issued | SHA-256 of the zip |
| :--- | :---- | :------ | :----- | :----- | :----------------- |
| US5TPAHI (Tampa) | 1:12,000 | 7 | 0 | 2026-07-28 | `ae0cf833e19f8c2bf5c641b5ee305762eeedcf1e3989e4521faa4fb81c2ea45b` |
| US5TPAGI (Tampa) | 1:12,000 | 4 | 1 | 2026-11-17 | `bac6ab7fd215423741ba33014eabed0a964594a1526b380d13ccb3fe2c7dcc85` |

**Licence.** NOAA ENCs are works of the United States Government and are free to use and
redistribute. This file is not an official NOAA product and is no substitute for the charts.

## What is taken from the chart

- **Land (LNDARE)** inside the window west -82.480, south 27.892, east -82.425, north 27.958: seven
  shores, among them Harbour Island and the mainland with Hookers Point. Davis Islands' own land is
  left out: the atlas draws it from OpenStreetMap (DATA_SOURCES.md, G01).
- **Dredged areas (DRGARE)**, by the chart's own names. Eleven a ship may be in: Hillsborough Bay
  Cut C and Cut D, Lower and Upper Sparkman Channel, Ybor Channel, the turning basin, the turning
  channel and the basin widener, and three berth pockets. Three no ship is ever given: Seddon
  Channel, Seddon Channel Turning Basin and Garrison Channel.
- **Lights (LIGHTS)**: 22 lit marks, with their colour and height.

## What is the atlas's own

- **The line a ship keeps to**: the boundary between the chart's two inner quarters of each
  channel, joined from the bay to the head of Ybor Channel (15 points, about 7 km).
- **Where a ship is turned**: the point of the turning basin's dredged water farthest from the land
  and from the ships at the cruise berths.
- **The six berths**: three for cruise ships (two in Ybor Channel and one on the turning channel)
  and three working berths at Hookers Point, each placed against the charted wall where the channel
  passes it, with the way the ship lies. The chart does not give berths. They name places, not
  terminals or operators, and no real ship or call is drawn.

## Gaps and limits

- **No OpenStreetMap coastline beyond Davis Islands.** The plan was to take the far shores from
  OpenStreetMap. On 2026-12-21 every connection to the Overpass service was reset during the TLS
  handshake, about eight attempts including after the host was allowed, so the far shores are the
  chart's land instead.
- **The chart's shoreline may be old.** NOAA notes that the shoreline in these cells may be more
  than twenty years old. Quays and fills built since are not necessarily shown.
- **Depths are not used.** Ships keep to the dredged areas. Each area keeps the chart's dredged
  depth, which the atlas does not draw, and soundings and depth contours were not read.
- **Simplified.** Land is simplified by 1.2 m and dredged areas by 0.5 m. Pieces of land under
  600 m² and holes under 500 m² are dropped. Everything is cut to the window, so the channel's
  southern end stops at the window's edge.

## Rebuild

Needs Python 3.9+ with shapely and pyogrio (GDAL with its S57 driver), in a scratch environment.

```sh
mkdir -p .local/port && cd .local/port
curl -fsSLO https://charts.noaa.gov/ENCs/US5TPAHI.zip
curl -fsSLO https://charts.noaa.gov/ENCs/US5TPAGI.zip
unzip -o US5TPAHI.zip -d enc-US5TPAHI && unzip -o US5TPAGI.zip -d enc-US5TPAGI
cd ../..
python scripts/port/build.py .local/port/enc-US5TPAHI/ENC_ROOT/US5TPAHI/US5TPAHI.000 .local/port/enc-US5TPAGI/ENC_ROOT/US5TPAGI/US5TPAGI.000 \
  public/atlas.json data/port/port.json --zip .local/port/US5TPAHI.zip --zip .local/port/US5TPAGI.zip --acquired 2026-12-21
npm run catalog
```

A new edition of either cell changes the hashes and can move the shores and the channel: review
the difference, and run `tests/atlas-life-ships.test.ts`, before committing it.
