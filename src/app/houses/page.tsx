import Link from 'next/link'
import { Suspense } from 'react'
import { ArrowUpRight, Compass } from 'lucide-react'
import {
  counts,
  dateText,
  documented,
  heroOf,
  houseBySlug,
  houseHref,
  mapHref,
  programClaim,
  programConflicts,
  record,
  streetMedia,
  timeline,
  unverified,
  TIER3_LABEL,
  type House,
} from '@/content/houses'
import { Collection, CollectionFallback } from '@/components/houses/collection'
import { Timeline } from '@/components/houses/timeline'
import { HouseFigure, SourceList, SourceRefs, SpecPlate, StatusPill, TierBadge } from '@/components/houses/parts'
import './houses.css'

export const metadata = {
  title: 'DPD Houses',
  description:
    'The houses of D. P. Davis’s 1924-1926 building program on Davis Islands, the Davis-era houses built around them, and what has been lost since 2015. Every figure is sourced, and what the record cannot yet prove is labelled.',
  alternates: { canonical: '/houses' },
}

const first = houseBySlug('32-aegean-ave')!
const villa = houseBySlug('116-w-davis-blvd')!
const claim = (id: string) => programClaim(id)!
const sinceYear = counts.core.first_loss_year

/** One of Davis's own two island homes: the photograph, the dates he lived there, and its end. */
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
          <span>
            Demolition permit {house.demolition!.permit}, issued {dateText(house.demolition!.date)}
          </span>
        </p>
        <p className="davisHomeLinks">
          <Link className="textlink" href={houseHref(house)}>
            Read the house dossier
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
        <p className="eyebrow">Davis Islands · 1924 to 2026</p>
        <h1>DPD Houses</h1>
        <p className="housesSub">Homes built by D. P. Davis Properties, and Davis-era homes still being verified.</p>
        <p className="deck">
          In 1925 D. P. Davis needed finished houses to sell an island that had only just risen from
          the bay. He built a handful through his company, set the style for everyone else, and lived
          in two of them himself. Both of his homes are gone now, cleared in 2024 and 2025. Neither had
          any local protection.
        </p>
        <ul className="survival" aria-label="What survives">
          <li>
            <span className="survivalValue">{counts.tier1.total}</span>
            <span className="survivalLabel">documented D. P. Davis houses</span>
            <span className="survivalNote">
              built, permitted or lived in by Davis, his company or its successor ·{' '}
              {counts.tier1.standing + counts.tier1.standing_altered} still stand
            </span>
          </li>
          <li>
            <span className="survivalValue">{counts.tier2.total}</span>
            <span className="survivalLabel">Davis-era houses on the National Register</span>
            <span className="survivalNote">built by others under his design rules, listed in 1989</span>
          </li>
          <li className="loss">
            <span className="survivalValue">
              {counts.core.demolished_since_2015} <small>of {counts.core.total}</small>
            </span>
            <span className="survivalLabel">documented houses demolished since {sinceYear}</span>
            <span className="survivalNote">
              and {counts.core.demolished_unconfirmed} more probably lost about 1997 (unconfirmed)
            </span>
          </li>
          <li className="loss">
            <span className="survivalValue">
              {counts.davis_homes.demolished} <small>of {counts.davis_homes.total}</small>
            </span>
            <span className="survivalLabel">of Davis’s own island homes gone</span>
            <span className="survivalNote">permits issued in {counts.davis_homes.years.join(' and ')}</span>
          </li>
          <li>
            <span className="survivalValue">{counts.local_landmarks}</span>
            <span className="survivalLabel">locally landmarked single-family houses</span>
            <span className="survivalNote">
              on the whole island <a href="#src-9424">(City of Tampa, 2024)</a>
            </span>
          </li>
        </ul>
        <div className="actions">
          <Link className="primary" href="/explore?layer=houses">
            <Compass size={20} />
            Explore on the 3D map
          </Link>
          <a className="textlink" href="#collection">
            Browse the {documented.length} documented houses
          </a>
          <a className="textlink" href="#frontier">
            The {unverified.length} houses still unverified
          </a>
        </div>
        <p className="tierKey">
          <TierBadge house={first} /> only for the {counts.tier1.total} houses the record ties to Davis or his
          company. <TierBadge house={documented.find((h) => h.tier === 2)!} /> for houses others built in his
          years. <TierBadge house={unverified[0]} /> where only the county’s year of construction is known.
        </p>
      </header>

      <section className="housesSection davisHomes" aria-labelledby="homesTitle">
        <div className="housesIntro">
          <p className="eyebrow">His own two homes</p>
          <h2 id="homesTitle">Where Davis lived</h2>
          <p>
            Davis lived on the islands for about a year. Both houses outlived him by almost a century, and
            both were permitted for demolition within nine months of each other after the storms of 2024.
          </p>
        </div>
        <div className="davisHomeGrid">
          <Home house={first} lived="By August 1925 to May 1926">
            <p>
              His first island home, across from the Administration Building, where he lived with his two
              sons while his villa went up. No examined source records its cost or its architect. It was
              cleared after Hurricane Helene.
            </p>
          </Home>
          <Home house={villa} lived="May to August 1926">
            <p>
              The $40,000 villa Franklin O. Adams, Jr. designed for him (building permit #26986, August
              1925). He had it for one summer before Stone & Webster took over his company; Howard G. Philbrook,
              president of the successor Davis Islands, Inc., lived here next. On July 15, 2025 the Historic Preservation Commission
              voted 4-0 to allow its demolition on economic hardship.
            </p>
          </Home>
        </div>
        <SourceRefs ids={[...new Set([...first.sources, ...villa.sources])]} />
      </section>

      <section className="housesSection" aria-labelledby="programTitle" id="program">
        <div className="housesIntro">
          <p className="eyebrow">1924 to 1931</p>
          <h2 id="programTitle">A style before a town</h2>
          <p>
            Davis began selling lots in October 1924, while the islands were still being pumped up from the
            bay floor. To prove the fill was a place to live, he needed finished houses on it. In November
            1924 he signed the Miami architect Martin L. Hampton to design the first Mediterranean Revival
            buildings; Hampton’s office drew 20 structures on the islands. From December the Tampa architect
            Franklin O. Adams, Jr. represented him locally and went on to design 29 that survived to 1989.
            Davis employed 19 architects in all.
          </p>
          <SourceRefs ids={[...claim('clm-9401').sources, ...claim('clm-9402').sources]} />
          <p>
            His company promoted early houses along Adalia and Aegean avenues as model homes, and wanted its
            officers living on the islands as proof. Lauriston G. Moore moved into Hampton’s $15,000 house at
            36 Aegean Avenue; vice president Arthur Y. Milam built a $40,000 villa by Adams at 301 Caspian
            Street. Most houses of these years were hollow clay tile under stucco, with barrel-tile roofs.
          </p>
          <SourceRefs ids={[...new Set([...claim('clm-9403').sources, ...claim('clm-9405').sources])]} />
          <p>
            The pace broke with the boom. The National Register’s survey counts 64 building permits on the
            islands by the end of 1925, only 14 in all of 1926, and 60 houses ready by the end of 1926. In
            August 1926 Stone & Webster took control and formed Davis Islands, Inc.; Davis sailed for Europe
            and was lost at sea that October. The new company was left holding unsold houses. It merged the
            twin houses at 98 and 100 West Davis Boulevard in 1927 and sold the pair at 129 and 131 to Stone &
            Webster executive Thomas J. Hanlon.
          </p>
          <SourceRefs ids={[...new Set([...claim('clm-9404').sources, ...claim('clm-9406').sources])]} />
          {programConflicts.map((c) => (
            <aside className="conflictNote" key={c.id} id={c.id}>
              <span className="conflictTag">Open question · {c.id}</span>
              <p>
                <strong>{c.title}.</strong> {c.what}
              </p>
              <p>{c.status}</p>
            </aside>
          ))}
          <p>
            In 1989 nineteen of the surviving houses were listed on the National Register of Historic
            Places. Listing honours a building; it does not stop its owner from pulling it down. Davis
            Islands has no local historic district, and the City’s list of local landmarks includes no
            single-family house on the island.
          </p>
          <SourceRefs ids={[...new Set([...claim('clm-9408').sources, 'src-0011'])]} />
        </div>
        <div className="streetStrip" aria-label="The streets in the Burgert Brothers photographs">
          {streetMedia.map((m) => (
            <HouseFigure key={m.asset_id} item={m} />
          ))}
        </div>
      </section>

      <section className="housesSection" aria-labelledby="timelineTitle" id="timeline">
        <div className="housesIntro">
          <p className="eyebrow">{timeline.length} dated milestones</p>
          <h2 id="timelineTitle">From the first contracts to the last permits</h2>
        </div>
        <Timeline />
      </section>

      <section className="housesSection" aria-labelledby="collectionTitle" id="collection">
        <div className="housesIntro">
          <p className="eyebrow">The documented houses</p>
          <h2 id="collectionTitle">Twenty houses with a written history</h2>
          <p>
            The {counts.tier1.total} D. P. Davis houses and the {counts.tier2.total} Davis-era houses whose
            permits, architects and first owners the 1989 National Register forms record. Filter them; the
            address keeps your choice, so a view can be shared.
          </p>
        </div>
        <Suspense fallback={<CollectionFallback />}>
          <Collection />
        </Suspense>
      </section>

      <section className="housesSection" aria-labelledby="frontierTitle" id="frontier">
        <details className="frontier">
          <summary>
            <span className="eyebrow">Research frontier</span>
            <h2 id="frontierTitle">
              {unverified.length} possible Davis-era houses (builder not yet verified)
            </h2>
            <p>
              The county’s records date these standing houses to 1924, 1925 or 1926, but their original
              builder permits have not yet been verified, so none of them is attributed to Davis or his
              company.
            </p>
          </summary>
          <div className="frontierTable">
            <table>
              <caption>
                Every row is a “{TIER3_LABEL}”. The year is the county assessor’s, not a verified
                construction date.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Address</th>
                  <th scope="col">County year built</th>
                  <th scope="col">Street context</th>
                  <th scope="col">Today</th>
                  <th scope="col">
                    <span className="srOnly">Links</span>
                  </th>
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
                      <td>{h.model_home_street ? 'On a street where Davis promoted model homes (context only)' : '—'}</td>
                      <td>Standing</td>
                      <td>
                        <Link href={mapHref(h)}>Map</Link>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <SourceRefs ids={['src-0095']} label="Source" />
        </details>
      </section>

      <section className="housesSection" aria-labelledby="sourcesTitle" id="sources">
        <div className="housesIntro">
          <p className="eyebrow">Sources and limits</p>
          <h2 id="sourcesTitle">What this rests on</h2>
          <p>
            Positions are the centres of today’s county parcels, good to about 15 metres, not surveyed
            building points. Status is as of December 2026, from the county’s parcel and permit records and
            the City’s building outlines. A date of demolition is the date the demolition permit was issued.
            Photographs stay with their libraries and are linked, never copied.
          </p>
        </div>
        <SourceList ids={cited} />
        <p className="housesBack">
          <Link className="textlink" href="/sources">
            The project’s full source register <ArrowUpRight size={15} />
          </Link>
        </p>
      </section>
    </article>
  )
}
