import Link from 'next/link'
import {
  record,
  helene,
  peak,
  stationById,
  feet,
  overTide,
  percent,
  dollars,
  count,
  easternTime,
  groupSources,
  storms,
} from '@/content/storms'
import { quietStorms, stormSources } from '@/content/storm-copy'
import { TrackViewer } from '@/components/storms/track-viewer'
import { GaugeChart } from '@/components/storms/gauge-chart'
import { FloodExplorer } from '@/components/storms/flood-explorer'
import { StormTheatre } from '@/components/storms/storm-theatre'
import { ClaimsLadder, BlockGroups } from '@/components/storms/claims'
import { DemolitionsByYear, RebuildSinceHelene } from '@/components/storms/rebuild-chart'
import { StormSources } from '@/components/storms/common'
import { steadyRate } from '@/components/storms/storm-sim'
import { BoldFacts, Reveal } from '@/components/reveal'
import { LinkedVideos } from '@/components/linked-videos'
import { stormVideos } from '@/content/linked-videos'
import { memoriesByEntity } from '@/resident-stories/queries'
import { cardWithEvent } from '@/content/timeline'
import { timelineHref } from '@/content/timeline-index'
import { ScrollRegion } from '@/components/scroll-region'
import './storms.css'

// Static, with resident accounts from the shared story cache (refreshed on every publish).
export const revalidate = 600

export const metadata = {
  title: 'Storms',
  description:
    'The hurricanes that came near Davis Islands since 1921, how high the water rose during Helene and Milton, which parts of the island flood, and what has been demolished and rebuilt since.',
  alternates: { canonical: '/storms' },
}

const { flood, nfip, demolitions } = record
const level = (wl: number) => flood.levels.find((l) => l.level === wl)!
/** "7.2 feet", above or below a normal high tide at the gauge. */
const rise = (value: number, station = record.islandGauge) =>
  Math.abs(overTide(value, stationById(station)!)).toFixed(1) + ' feet'
const helenePeak = peak('helene')!
const miltonLow = peak('milton')!
const stPete = peak('helene', '8726520')!
const atPeak = level(8.054)
// The island timeline's card for Helene (evt-1222), which links back here.
const heleneCard = cardWithEvent('evt-1222')
const closest = storms
  .filter((s) => s.closestMi != null)
  .sort((a, b) => a.closestMi! - b.closestMi!)[0]
const tracked = storms.filter((s) => s.track).length
const { postHelene, baseline } = demolitions
const eastBay = stationById(record.islandGauge)!

export default async function StormsPage() {
  // Every storm's resident accounts in one cached read, so choosing a storm shows its own at once.
  const accounts = await memoriesByEntity(
    storms.map((s) => ({ entity_type: 'event' as const, entity_id: s.id })),
    3,
  )
  return (
    <article className="storms">
      <header className="wrap stormsHead">
        <p className="eyebrow">Hurricanes and flooding · 1921 to 2026</p>
        <h1>When the bay came in</h1>
        <p className="deck">
          Before Helene, the last major storm surge to hit Tampa was in 1921, and Davis Islands had
          not been built yet. Here are the storms that came near the island since, the night Helene
          flooded it, and what has been torn down and rebuilt.
        </p>
        <BoldFacts
          facts={[
            <>
              On September 27, 2024, Hurricane Helene pushed the bay{' '}
              <strong>{rise(helenePeak.max)}</strong> above a normal high tide and put an estimated{' '}
              <strong>{percent(atPeak.share)} of the island</strong> under water.
            </>,
            <>
              Since then, <strong>{postHelene.parcels} lots</strong> have had a demolition permit.
            </>,
          ]}
        />
        <nav className="stormsToc" aria-label="On this page">
          <a href="#tracks">A century of storms</a>
          <a href="#gauges">Water levels during Helene and Milton</a>
          <a href="#footage">Video of the flooding</a>
          <a href="#replay">Replay the two storms</a>
          <a href="#flood">What floods at each water level</a>
          <a href="#claims">Flood insurance claims</a>
          <a href="#rebuild">Demolitions and rebuilding</a>
        </nav>
      </header>

      <section className="stormsSection" id="tracks" aria-labelledby="tracksTitle">
        <div className="stormsIntro">
          <h2 id="tracksTitle">A century of storms</h2>
          <p>
            These {tracked} hurricanes and tropical storms passed within about 160 miles of the
            island between 1921 and 2024. The closest was in October {closest.year},{' '}
            {closest.closestMi} miles away. In 1985 Elena forced Tampa General Hospital to evacuate.
            Eta, Idalia and Debby flooded streets in 2020, 2023 and 2024.
          </p>
          <p>
            Helene never came closer than {helene.closestMi} miles. A storm that passes to the west
            blows the Gulf into the bay. Pick a storm to see its path and what it did here.
          </p>
        </div>
        <TrackViewer accounts={accounts} />
      </section>

      <section className="stormsSection" id="gauges" aria-labelledby="gaugesTitle">
        <div className="stormsIntro">
          <h2 id="gaugesTitle">Water levels during Helene and Milton</h2>
          <p>
            Helene stayed far offshore, and its winds pushed water into Tampa Bay for a day. At East
            Bay, the tide gauge about {gaugeMiles()} miles from the island, the water peaked{' '}
            {rise(helenePeak.max)} above a normal high tide at 12:42 a.m. on September 27. St.
            Petersburg reached {rise(stPete.max, '8726520')}, the highest since that gauge started
            in 1947.
          </p>
          <p>
            Milton did the opposite thirteen days later. It came ashore to the south, and its winds
            blew the water out until the bay stood {rise(miltonLow.min)} below a normal high tide.
            The damage Milton did on the island came from wind and rain.
          </p>
          {heleneCard && (
            <p>
              <Link className="textlink" href={timelineHref(heleneCard.slug)} prefetch={false}>
                Helene on the island timeline
              </Link>
            </p>
          )}
        </div>
        <GaugeChart />
        <StormSources ids={['src-1207', 'src-1208', 'src-1201', 'src-1202']} />
      </section>

      <section className="stormsSection" id="footage" aria-labelledby="footageTitle">
        <div className="stormsIntro">
          <h2 id="footageTitle">Video of the flooding</h2>
        </div>
        <LinkedVideos slug="storms" group={stormVideos} embed />
      </section>

      <section className="stormsSection" id="replay" aria-labelledby="replayTitle">
        <div className="stormsIntro">
          <h2 id="replayTitle">Replay Helene and Milton hour by hour</h2>
          <p>
            Watch the bay rise over the island in Helene and drain away in Milton. At Helene’s peak
            most lots were under an estimated one to three feet of water. Peter O. Knight Airport
            was under as much as four feet, and the flood barrier around Tampa General Hospital
            held.
          </p>
        </div>
        <StormTheatre />
        <StormSources
          ids={[
            'src-1207',
            'src-1212',
            'src-1206',
            'src-1218',
            'src-1225',
            'src-1227',
            'src-1229',
            'src-1230',
            'src-1213',
          ]}
        />
      </section>

      <section className="stormsSection" id="flood" aria-labelledby="floodTitle">
        <div className="stormsIntro">
          <h2 id="floodTitle">What floods at each water level</h2>
          <p>
            Most of the island was built up to about the same height, so once the water gets high
            enough it covers nearly everything at once. When the bay is about 4 feet above a normal
            high tide, an estimated {percent(level(5).share)} of the island floods. One foot higher,
            it is {percent(level(6).share)}. One more foot, {percent(level(7).share)}. In Helene it
            was {percent(atPeak.share)}, typically about two feet deep.
          </p>
          <p>Move the water level, pick a past storm, or play the night of Helene.</p>
        </div>
        <FloodExplorer />
        <details className="tableView depthTable">
          <summary>Acres and depth at each water level</summary>
          <ScrollRegion className="tableScroll" label="Acres and depth at each water level">
            <table>
              <thead>
                <tr>
                  <th scope="col">Feet above a normal high tide</th>
                  <th scope="col">Feet above survey zero (NAVD88)</th>
                  <th scope="col">Acres under water</th>
                  <th scope="col">Share of the island</th>
                  <th scope="col">Typical depth (ft)</th>
                  <th scope="col">Middle half of depths (ft)</th>
                </tr>
              </thead>
              <tbody>
                {flood.levels.map((l) => (
                  <tr key={l.level}>
                    <th scope="row">
                      {overTide(l.level).toFixed(1)}
                      {l.level === 8.054
                        ? ' (Helene at East Bay)'
                        : l.level === 7.618
                          ? ' (Helene at Old Port Tampa)'
                          : ''}
                    </th>
                    <td>{l.level}</td>
                    <td>{l.acres}</td>
                    <td>{percent(l.share, 1)}</td>
                    <td>{l.depth.median}</td>
                    <td>
                      {l.depth.p25} to {l.depth.p75}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </details>
        <StormSources ids={['src-1212', 'src-1207', 'src-1219']}>
          <p>
            The figures in the text and the table come from a fine grid of the ground. The map uses
            a coarser one, so its share of the island reads higher: 98% at Helene’s peak instead of
            97%.
          </p>
        </StormSources>
      </section>

      <section className="stormsSection" id="claims" aria-labelledby="claimsTitle">
        <div className="stormsIntro">
          <h2 id="claimsTitle">Flood insurance claims</h2>
          <p>
            Helene brought {count(nfip.helene.claims)} federal flood insurance claims from the
            island and {dollars(nfip.helene.paid)} in payments. Every other flood in FEMA’s file for
            the island adds up to {count(nfip.totals.claims - nfip.helene.claims)} claims and{' '}
            {dollars(nfip.totals.paid - nfip.helene.paid)}.
          </p>
        </div>
        <ClaimsLadder />
        <BlockGroups />
        <StormSources ids={['src-1215', 'src-1216', 'src-1217', 'src-1207', 'src-1219']} />
      </section>

      <section className="stormsSection" id="rebuild" aria-labelledby="rebuildTitle">
        <div className="stormsIntro">
          <h2 id="rebuildTitle">Demolitions and rebuilding since Helene</h2>
          <p>
            From {baseline.from} to {baseline.to}, about {Math.round(baseline.perYear)} lots a year
            on the island had a demolition permit. In 2025,{' '}
            {demolitions.byYear.find((r) => r.year === 2025)!.parcels} did. Of the{' '}
            {postHelene.parcels} lots with a permit since Helene, {postHelene.withNewConstruction}{' '}
            also have one for a new house.
          </p>
          <p>
            After the storm the City mailed nearly 2,000 damage letters across Tampa. A house that
            would cost more than half its value to repair has to be brought up to today’s code. A
            new house in the island’s flood zones must have its lowest floor at or above the federal
            flood elevation.
          </p>
        </div>
        <DemolitionsByYear />
        <RebuildSinceHelene />
        <StormSources ids={['src-1213', 'src-1221', 'src-1246']} />
      </section>

      <section className="stormsSection stormsSources" aria-label="All sources">
        <Reveal id="sources" label="All sources and methods" className="viewSources">
          <h3>Water levels</h3>
          <p>
            A normal high tide here means NOAA’s average of each day’s higher high tide (MHHW),
            taken at each gauge. At East Bay that is {feet(eastBay.offset)} above NAVD88, the zero
            used on flood maps and surveys, so Helene’s peak of {feet(helenePeak.max)} NAVD88 was{' '}
            {feet(overTide(helenePeak.max), 1)} above a normal high tide. The peak and low come from
            NOAA’s six-minute readings and the charts from its hourly ones. The National Hurricane
            Center puts Helene’s surge at East Bay at 7.84 ft above the predicted tide. Our own
            subtraction of NOAA’s tide prediction gives {feet(helenePeak.maxSurge)}. Eta’s level is
            the City of Tampa’s reading.
          </p>
          <h3>How much of the island floods</h3>
          <p>
            The flood figures are estimates. We filled the island’s ground, surveyed by laser in
            January 2025, up to a given bay level wherever the water could reach. That was after the
            storms and after some demolitions. Real water came through low seawalls and storm
            drains, took time to spread and drained slowly, and we have no high-water marks from the
            island to check the estimate against. The map and the replay use a coarser grid than the
            figures in the text, so they read higher: about one point at Helene’s peak, and up to
            seven when the bay is about 5 feet above a normal high tide.
          </p>
          <p>
            Accounts of the depth differ. A TV report put five to eight feet of storm surge in
            island neighborhoods. The National Hurricane Center gives 5 to 7 feet above the ground
            as the most anywhere in Tampa Bay. Our estimate for the island is about two feet over
            most of the ground. The airport authority reported up to four feet on the airfield,
            where our estimate is lower.
          </p>
          <h3>The storms</h3>
          <p>
            Distances and winds are the National Hurricane Center’s best estimates, worked out
            between its six-hourly positions. For {quietStorms()} of the {storms.length} storms we
            found no account of what happened on the island.
          </p>
          <h3>Claims, permits and power</h3>
          <p>
            The claims are for census tract 54.01, which is exactly the island. They cover federal
            flood insurance only, so losses without a policy or below the deductible are not in
            them.
          </p>
          <p>
            A demolition permit is dated when it is issued, not when the house came down. The permit
            history is reliable here from 2006. The {baseline.from} to {baseline.to} average is{' '}
            {baseline.perYear} lots a year. The replay compares against 2015 to 2023, when it was{' '}
            {steadyRate.toFixed(1)}.
          </p>
          <p>
            Power outages are reported for the county, not the island. Milton’s worst was{' '}
            {record.outages.milton.pctOut}% of {record.outages.milton.utility}’s{' '}
            {record.outages.milton.county} County accounts, at{' '}
            {easternTime(record.outages.milton.time)}.
          </p>
          <p>
            Everything here was compiled from public records on{' '}
            {record.asOf.replace(/^(\d{4})-12-(\d{2})$/, 'December $2, $1')}. The page gives no
            addresses or owners. Land outlines on the track map are from Natural Earth. The{' '}
            <Link href="/sources">full source list</Link> covers the rest of the project.
          </p>
          <div className="sourceGroups">
            {groupSources().map((g) => (
              <section key={g.key} aria-labelledby={'group-' + g.key}>
                <h3 id={'group-' + g.key}>{g.title}</h3>
                <ul className="sourceList">
                  {stormSources(g.items.map((s) => s.id)).map((s) => (
                    <li key={s.id} id={s.id} data-source-id={s.id}>
                      {s.href ? (
                        <a href={s.href} rel="noreferrer">
                          {s.title}
                        </a>
                      ) : (
                        <span>{s.title}</span>
                      )}
                      {s.detail && <small>{s.detail}</small>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </Reveal>
      </section>
    </article>
  )
}

/** Miles from the island to its nearest gauge. */
function gaugeMiles() {
  return Math.round(eastBay.km / 1.609)
}
