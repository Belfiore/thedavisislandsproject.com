import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import {
  record,
  helene,
  peak,
  feet,
  percent,
  dollars,
  count,
  easternTime,
  groupSources,
  storms,
} from '@/content/storms'
import { TrackViewer } from '@/components/storms/track-viewer'
import { GaugeChart } from '@/components/storms/gauge-chart'
import { FloodExplorer } from '@/components/storms/flood-explorer'
import { StormTheatre } from '@/components/storms/storm-theatre'
import { ClaimsLadder, BlockGroups } from '@/components/storms/claims'
import { DemolitionsByYear, RebuildSinceHelene } from '@/components/storms/rebuild-chart'
import { Cite, LayerTag } from '@/components/storms/common'
import { LinkedVideos } from '@/components/linked-videos'
import { stormVideos } from '@/content/linked-videos'
import { memoriesByEntity } from '@/resident-stories/queries'
import { cardWithEvent } from '@/content/timeline'
import { timelineHref } from '@/content/timeline-index'
import './storms.css'

// Static, with resident accounts from the shared story cache (refreshed on every publish).
export const revalidate = 600

export const metadata = {
  title: 'Storms',
  description:
    'A century of hurricanes near Davis Islands, Hurricane Helene’s surge on the tide gauges, which parts of the island the bay reaches at each level, and the teardowns that followed.',
  alternates: { canonical: '/storms' },
}

const { flood, nfip, demolitions } = record
const level = (wl: number) => flood.levels.find((l) => l.level === wl)!
const helenePeak = peak('helene')!
const miltonLow = peak('milton')!
const stPete = peak('helene', '8726520')!
// The island timeline's card for Helene (evt-1222), which links back here.
const heleneCard = cardWithEvent('evt-1222')
const closest = storms
  .filter((s) => s.closestNm != null)
  .sort((a, b) => a.closestNm! - b.closestNm!)[0]
const tracked = storms.filter((s) => s.track).length

export default async function StormsPage() {
  // Every storm's resident accounts in one cached read, so choosing a storm shows its own at once.
  const accounts = await memoriesByEntity(
    storms.map((s) => ({ entity_type: 'event' as const, entity_id: s.id })),
    3,
  )
  return (
    <article className="storms">
      <header className="wrap stormsHead">
        <p className="eyebrow">Storms and surge · 1921 to 2026</p>
        <h1>When the bay came in</h1>
        <p className="deck">
          Davis Islands is dredged fill, and half its land sits between {feet(flood.ground.p25, 1)}{' '}
          and {feet(flood.ground.p75, 1)} above the survey datum. For a century the storms that came
          near left little trace in the island’s records. On the night of September 26, 2024,
          Hurricane Helene passed {helene.closestNm} nautical miles offshore and pushed Hillsborough
          Bay over almost all of it.
        </p>
        <ul className="statRow">
          <li>
            <span className="statLabel">Peak water at the East Bay gauge</span>
            <span className="statValue">{feet(helenePeak.max)}</span>
            <span className="statNote">NAVD88, {easternTime(helenePeak.maxTime)}</span>
            <LayerTag layer="measured" />
          </li>
          <li>
            <span className="statLabel">Island land under water at that peak</span>
            <span className="statValue">{percent(level(8.054).share)}</span>
            <span className="statNote">
              typical depth {feet(level(8.054).depth.median, 1)} above the ground
            </span>
            <LayerTag layer="modeled" />
          </li>
          <li>
            <span className="statLabel">Flood insurance claims from the island</span>
            <span className="statValue">{count(nfip.helene.claims)}</span>
            <span className="statNote">{dollars(nfip.helene.paid)} paid</span>
            <LayerTag layer="recorded" />
          </li>
          <li>
            <span className="statLabel">Lots with a demolition permit since</span>
            <span className="statValue">{demolitions.postHelene.parcels}</span>
            <span className="statNote">
              about {demolitions.baseline.expectedSinceHelene} at the earlier pace
            </span>
            <LayerTag layer="recorded" />
          </li>
        </ul>
        <nav className="stormsToc" aria-label="On this page">
          <a href="#tracks">A century of storms</a>
          <a href="#gauges">Helene and Milton at the gauges</a>
          <a href="#footage">The water on camera</a>
          <a href="#replay">The two storms, hour by hour</a>
          <a href="#flood">Which parts go under</a>
          <a href="#rebuild">After the water</a>
          <a href="#sources">Sources and limits</a>
        </nav>
      </header>

      <section className="stormsSection" id="tracks" aria-labelledby="tracksTitle">
        <div className="stormsIntro">
          <p className="eyebrow">1921 to 2024</p>
          <h2 id="tracksTitle">A century of storms</h2>
          <p>
            The National Hurricane Center’s best-track database holds {tracked} tropical cyclones
            that passed within about 160 statute miles of the island since 1921. The closest, the{' '}
            {closest.label}, crossed Tampa Bay {closest.closestNm} nautical miles away. Most left
            nothing in the island’s record that this project could find. Elena in 1985 emptied Tampa
            General Hospital; Eta in 2020, Idalia in 2023 and Debby in 2024 put water in the
            streets.
          </p>
          <p>
            Helene never came closer than {helene.closestNm} nautical miles. It did not need to. A
            storm passing west of the bay drives the wind, and the water, in from the Gulf. Pick a
            storm on the strip or the map to see its track and what the record says it did here.
          </p>
        </div>
        <TrackViewer accounts={accounts} />
        <Cite ids={['src-1206', 'src-1207']} />
      </section>

      <section className="stormsSection" id="gauges" aria-labelledby="gaugesTitle">
        <div className="stormsIntro">
          <p className="eyebrow">September and October 2024</p>
          <h2 id="gaugesTitle">Helene and Milton at the gauges</h2>
          <p>
            Two storms, thirteen days apart, did opposite things to the bay. Helene stayed far
            offshore to the west, and its winds piled water into Tampa Bay for a day. The East Bay
            gauge, {islandKm()} kilometres from the island, peaked at {feet(helenePeak.max)} above
            NAVD88 ({easternTime(helenePeak.maxTime)}), with the surge alone{' '}
            {feet(helenePeak.maxSurge, 1)} above the predicted tide. St. Petersburg, recording since
            1947, reached {feet(stPete.max)}.
          </p>
          <p>
            Milton came ashore to the south and crossed the state with the bay on its north side.
            Its winds blew the water out: East Bay fell to {feet(miltonLow.min)} (
            {easternTime(miltonLow.minTime)}). Milton did its damage on the island with wind and
            rain.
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
        <Cite ids={['src-1207', 'src-1208', 'src-1201', 'src-1202']} />
      </section>

      <section className="stormsSection" id="footage" aria-labelledby="footageTitle">
        <div className="stormsIntro">
          <p className="eyebrow">Photographs of the water, in motion</p>
          <h2 id="footageTitle">The water on camera</h2>
          <p>
            The gauges and the flood model say how high the bay rose. These clips show the streets.
            Helene’s surge is the first; reports of the aftermath, the empty island before Milton,
            residents a year later, and drone video of the 2023 flooding follow as links.
          </p>
        </div>
        <LinkedVideos slug="storms" group={stormVideos} embed />
      </section>

      <section className="stormsSection" id="replay" aria-labelledby="replayTitle">
        <div className="stormsIntro">
          <p className="eyebrow">A replay in Eastern time</p>
          <h2 id="replayTitle">The two storms, hour by hour</h2>
          <p>
            The same gauge readings, laid over the island. The bay rises and falls with the East Bay
            gauge. Where it goes on land is a model: each patch of ground takes water once the gauge
            passes the level at which the bay can reach it, drawn at that depth. At Helene’s peak
            that is one to three feet over most lots, not a wall of water. The sun, the dark and the
            dawn are where they were. Cloud, rain and sound follow the National Hurricane Center’s
            track and wind radii, and are a drawing of the weather, not a recording of it.
          </p>
          <p>
            Two things on the island are known from the record and shown as such: Peter O. Knight
            Airport went under by as much as four feet, and the flood barrier around Tampa General
            Hospital held. Milton, thirteen days later, is the opposite picture. The bay drains away
            from the seawalls and the county goes dark.
          </p>
        </div>
        <StormTheatre />
        <Cite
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
          <p className="eyebrow">A model from the 2025 lidar</p>
          <h2 id="floodTitle">Which parts go under</h2>
          <p>
            The island was built up to a fairly even height, so the bay does not creep in. It
            arrives all at once. At 5 feet above NAVD88 the bay reaches {percent(level(5).share)} of
            the island’s land. At 6 feet it reaches {percent(level(6).share)}; at 7 feet,{' '}
            {percent(level(7).share)}. At Helene’s peak it reached {percent(level(8.054).share)}, at
            a typical depth of {feet(level(8.054).depth.median, 1)} above the ground, not 8 feet.
          </p>
          <p>
            Move the level, choose a storm’s peak, or play Helene’s night as the East Bay gauge
            recorded it. Each cell of the map is 4 metres across and turns blue when water from the
            bay can reach it.
          </p>
        </div>
        <FloodExplorer />
        <details className="tableView depthTable">
          <summary>Area and depth at each level, from the 2 m model</summary>
          <div className="tableScroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Bay level (ft NAVD88)</th>
                  <th scope="col">Acres reached</th>
                  <th scope="col">Share of land</th>
                  <th scope="col">Median depth (ft)</th>
                  <th scope="col">Middle half of depths (ft)</th>
                </tr>
              </thead>
              <tbody>
                {flood.levels.map((l) => (
                  <tr key={l.level}>
                    <th scope="row">
                      {l.level}
                      {l.level === 8.054
                        ? ' (Helene, East Bay)'
                        : l.level === 7.618
                          ? ' (Helene, Old Port Tampa)'
                          : ''}
                    </th>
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
          </div>
          <p className="chartNote">
            Of {flood.landAcres} acres of island land. The map above takes the lowest of every four
            2 m cells, so it runs a point or two wetter than these figures.
          </p>
        </details>
        <Cite ids={['src-1212', 'src-1207', 'src-1219']} />

        <div className="stormsIntro">
          <h3>What the water cost</h3>
          <p>
            Flood insurance claims follow the water closely. Below about 5 feet the island filed a
            handful in each storm. Helene brought {count(nfip.helene.claims)} claims and{' '}
            {dollars(nfip.helene.paid)} in payments, against {count(nfip.policiesInForce)} policies
            in force on the day. All the other flood events in FEMA’s file for the island together
            brought {count(nfip.totals.claims - nfip.helene.claims)} claims and{' '}
            {dollars(nfip.totals.paid - nfip.helene.paid)}.
          </p>
        </div>
        <ClaimsLadder />
        <BlockGroups />
        <Cite ids={['src-1215', 'src-1216', 'src-1217', 'src-1207']} />
      </section>

      <section className="stormsSection" id="rebuild" aria-labelledby="rebuildTitle">
        <div className="stormsIntro">
          <p className="eyebrow">2005 to 2026</p>
          <h2 id="rebuildTitle">After the water</h2>
          <p>
            For two decades about {Math.round(demolitions.baseline.perYear)} lots a year on the
            island had a demolition permit. After Helene the City sent substantial-damage letters,
            and owners weighed raising or repairing a flooded house against starting over. In 2025
            the permit history shows {demolitions.byYear.find((r) => r.year === 2025)!.parcels} lots
            with a full-demolition permit. From the first, on{' '}
            {easternDateLong(demolitions.postHelene.first)}, to December 2026 there are{' '}
            {demolitions.postHelene.parcels}; at the earlier pace there would have been about{' '}
            {demolitions.baseline.expectedSinceHelene}.
          </p>
          <p>
            New houses must sit higher. Federal floodplain rules require a new house in the island’s
            mapped flood zones to have its lowest floor at or above the base flood elevation. The
            permit records here do not give each new house’s floor height, so the chart counts
            new-house permits, not heights.
          </p>
        </div>
        <DemolitionsByYear />
        <RebuildSinceHelene />
        <Cite ids={['src-1213', 'src-1221', 'src-1246']} />
      </section>

      <section className="stormsSection" id="sources" aria-labelledby="sourcesTitle">
        <div className="stormsIntro">
          <p className="eyebrow">Sources and limits</p>
          <h2 id="sourcesTitle">What this page rests on</h2>
          <p>
            Every figure on this page comes from public records and public-domain federal data,
            compiled by the project’s research desk on{' '}
            {record.asOf.replace(/^(\d{4})-12-(\d{2})$/, 'December $2, $1')}. Nothing here names a
            single house: there are no addresses, owners or permit wording. The replay’s last
            chapter marks where the {demolitions.postHelene.parcels} lots with a demolition permit
            stand, with the permit’s issue date and nothing else.
          </p>
        </div>
        <ul className="limits">
          <li>
            <strong>Modeled water is not observed water.</strong> The flood map fills every cell the
            bay can reach at a given level. Real water came through low seawalls and storm drains,
            took time to spread and drained slowly. No high-water marks from the island were found
            to check it against.
          </li>
          <li>
            <strong>The lidar was flown in January 2025,</strong> after the storms and after some
            demolitions. Fill and new slabs since then are not in the model.
          </li>
          <li>
            <strong>Permits show intent.</strong> A demolition permit is dated when issued, not when
            the house came down. The permit history begins in the 1990s and is reliable here from
            2006.
          </li>
          <li>
            <strong>Flood claims count insured losses only.</strong> Owners without a flood policy,
            and losses below the deductible, are not in them.
          </li>
          <li>
            <strong>Power outages are known only for the county.</strong>{' '}
            {record.outages.milton.utility} reported {record.outages.milton.pctOut}% of{' '}
            {record.outages.milton.county} accounts out at {easternTime(record.outages.milton.time)}
            , Milton’s worst; there is no record for the island alone (
            <a href="#src-1218">Florida PSC</a>).
          </li>
        </ul>
        <div className="sourceGroups">
          {groupSources().map((g) => (
            <section key={g.key} aria-labelledby={'group-' + g.key}>
              <h3 id={'group-' + g.key}>{g.title}</h3>
              <ul>
                {g.items.map((s) => (
                  <li key={s.id} id={s.id}>
                    {s.href ? (
                      <a href={s.href} className="textlink" rel="noopener">
                        {s.title}
                        <ArrowUpRight size={14} />
                      </a>
                    ) : (
                      s.title
                    )}
                    <small>{[s.publisher, s.date, s.id].filter(Boolean).join(' · ')}</small>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="chartNote">
          Land outlines on the track map: Natural Earth, public domain. See the full{' '}
          <Link href="/sources" className="textlink">
            source register
          </Link>{' '}
          for the rest of the project.
        </p>
      </section>
    </article>
  )
}

function islandKm() {
  return record.stations.find((s) => s.id === record.islandGauge)!.km
}
function easternDateLong(day: string) {
  return new Date(day + 'T16:00:00Z').toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
