import Link from 'next/link'
import { Suspense } from 'react'
import { Compass } from 'lucide-react'
import {
  counts,
  documented,
  heroOf,
  houseBySlug,
  houseHref,
  mapHref,
  noteText,
  programConflicts,
  record,
  streetMedia,
  timeline,
  unverified,
  type House,
} from '@/content/houses'
import { Collection, CollectionFallback } from '@/components/houses/collection'
import { Timeline } from '@/components/houses/timeline'
import { HouseFigure, HouseSources, SpecPlate, StatusPill } from '@/components/houses/parts'
import { BoldFacts } from '@/components/reveal'
import './houses.css'

export const metadata = {
  title: 'DPD Houses',
  description:
    'The houses D. P. Davis and his company built on Davis Islands in the 1920s, the houses built around them, and which ones have been torn down.',
  alternates: { canonical: '/houses' },
}

const first = houseBySlug('32-aegean-ave')!
const villa = houseBySlug('116-w-davis-blvd')!

/** One of Davis's own two island homes: the photograph, when he lived there, and its end. */
function Home({ house, lived, children }: { house: House; lived: string; children: React.ReactNode }) {
  const hero = heroOf(house)
  return (
    <article className="davisHome">
      {hero ? <HouseFigure item={hero} eager /> : <SpecPlate house={house} />}
      <div className="davisHomeText">
        <p className="eyebrow">{lived}</p>
        <h3>
          <Link href={houseHref(house)}>{house.address}</Link>
        </h3>
        {children}
        <p className="davisHomeEnd">
          <StatusPill house={house} />
        </p>
        <p className="davisHomeLinks">
          <Link className="textlink" href={houseHref(house)}>
            More about this house
          </Link>
          <Link className="textlink" href={mapHref(house)}>
            See the lot on the 3D map
          </Link>
        </p>
      </div>
    </article>
  )
}

export default function HousesPage() {
  const cited = [
    ...record.programClaims.flatMap((c) => c.sources),
    ...timeline.flatMap((e) => e.sources),
    ...programConflicts.flatMap((c) => c.sources),
    ...first.sources,
    ...villa.sources,
    'src-0095',
  ]
  return (
    <article className="housesPage">
      <header className="wrap housesHead">
        <h1>DPD Houses</h1>
        <p className="deck">
          In 1925 D. P. Davis was selling lots on an island still being pumped up from the bay. He needed
          finished houses to show buyers. Six houses trace back to him or his company, and four of them
          are still standing. He lived in the other two.
        </p>
        <BoldFacts
          facts={[
            <>
              <strong>{counts.core.demolished_since_2015}</strong> of the {counts.core.total} historic houses on
              this page have been torn down since {counts.core.first_loss_year}.
            </>,
            <>
              <strong>No house</strong> on Davis Islands is protected as a City of Tampa landmark.
            </>,
          ]}
        />
        <div className="actions">
          <Link className="primary" href="/explore?layer=houses">
            <Compass size={20} />
            Explore on the 3D map
          </Link>
          <a className="textlink" href="#collection">
            See all {documented.length} houses
          </a>
        </div>
      </header>

      <section className="housesSection davisHomes" aria-labelledby="homesTitle">
        <div className="housesIntro">
          <h2 id="homesTitle">Where Davis lived</h2>
          <p>
            Davis lived on the islands for about a year, in two houses. Both were torn down after the
            hurricanes of 2024.
          </p>
        </div>
        <div className="davisHomeGrid">
          <Home house={first} lived="1925 to May 1926">
            <p>
              Davis lived here with his two sons while his villa was being built. The company’s
              Administration Building was across the street.
            </p>
          </Home>
          <Home house={villa} lived="May to August 1926">
            <p>
              Davis built this $40,000 villa for himself and had it for one summer. Franklin O. Adams, Jr.
              designed it. Howard G. Philbrook, who ran the company that took over the islands, lived here
              next.
            </p>
          </Home>
        </div>
      </section>

      <section className="housesSection" aria-labelledby="programTitle" id="program">
        <div className="housesIntro">
          <h2 id="programTitle">How the first houses got built</h2>
          <p>
            Davis started selling lots in October 1924. That November he hired Martin L. Hampton, a Miami
            architect, to design the first buildings in the Mediterranean Revival style. Franklin O. Adams,
            Jr. represented Hampton in Tampa at first, then designed many of the houses himself.
          </p>
          <p>
            The company showed off early houses on Adalia and Aegean avenues as model homes, and it wanted
            its own officers living on the islands. Lauriston G. Moore moved into 36 Aegean Avenue. Arthur Y.
            Milam, the vice president, built at 301 Caspian Street.
          </p>
          <p>
            Then the land boom ended. The city issued 64 building permits on the islands by the end of 1925
            and only 14 in 1926. Stone & Webster took over that August, and Davis was lost at sea in October.
            The new owners were left with houses nobody had bought.
          </p>
          <p>
            Nineteen of the houses went on the National Register of Historic Places in 1989. The
            listing does not stop an owner from tearing a house down.
          </p>
        </div>
        <div className="streetStrip" aria-label="The streets in the Burgert Brothers photographs">
          {streetMedia.map((m) => (
            <HouseFigure key={m.asset_id} item={m} />
          ))}
        </div>
      </section>

      <section className="housesSection" aria-labelledby="timelineTitle" id="timeline">
        <div className="housesIntro">
          <h2 id="timelineTitle">The houses, year by year</h2>
        </div>
        <Timeline />
      </section>

      <section className="housesSection" aria-labelledby="collectionTitle" id="collection">
        <div className="housesIntro">
          <h2 id="collectionTitle">The {documented.length} houses</h2>
          <p>
            Six are D. P. Davis houses. Private owners and builders put up the other {counts.tier2.total} between
            1925 and 1931, following his company’s design rules.
          </p>
        </div>
        <Suspense fallback={<CollectionFallback />}>
          <Collection />
        </Suspense>
      </section>

      <section className="housesSection" aria-labelledby="othersTitle" id="others">
        <details className="otherHouses">
          <summary>
            <h2 id="othersTitle">{unverified.length} more houses from the same years</h2>
            <p>
              County records date these houses to 1924, 1925 or 1926, and all of them are standing. They
              are not counted as D. P. Davis houses.
            </p>
          </summary>
          <div className="otherHousesTable">
            <table>
              <thead>
                <tr>
                  <th scope="col">Address</th>
                  <th scope="col">Year built</th>
                  <th scope="col">On the 3D map</th>
                </tr>
              </thead>
              <tbody>
                {[...unverified]
                  .sort((a, b) => a.year_built - b.year_built || a.address.localeCompare(b.address, 'en', { numeric: true }))
                  .map((h) => (
                    <tr key={h.id}>
                      <th scope="row">
                        <Link href={houseHref(h)}>{h.address}</Link>
                      </th>
                      <td>{h.year_built}</td>
                      <td>
                        <Link href={mapHref(h)} aria-label={'See ' + h.address + ' on the 3D map'}>
                          See it
                        </Link>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="housesSection housesSources">
        <HouseSources id="sources" ids={cited}>
          <p>
            Whether a house is standing comes from county and City records as of December 2026. The year of a
            demolition is the year its permit was issued. {programConflicts.map(noteText).join(' ')}
          </p>
          <p>
            Map pins sit at the center of today’s lot. The photographs belong to the libraries and
            photographers named under them.
          </p>
        </HouseSources>
      </section>
    </article>
  )
}
