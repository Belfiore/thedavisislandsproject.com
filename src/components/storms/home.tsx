import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { record, percent, count, dollars } from '@/content/storms'

const { byYear, baseline, postHelene } = record.demolitions
const top = Math.max(...byYear.map((r) => r.parcels))

/** The home page's pointer to /storms: what Helene did, and the demolitions since. */
export function HomeStorms() {
  const atPeak = record.flood.levels.find((l) => l.level === 8.054)!
  return (
    <section className="wrap featured homeStorms" aria-labelledby="home-storms">
      <div className="sectionHead">
        <h2 id="home-storms">Storms and surge</h2>
        <Link href="/storms">
          See the storms <ArrowRight size={18} />
        </Link>
      </div>
      <div className="homeStormsBody">
        <div>
          <p className="homeStormsLead">
            Hurricane Helene put an estimated {percent(atPeak.share)} of the island under water on
            the night of September 26, 2024. Federal flood insurance paid{' '}
            {dollars(record.nfip.helene.paid)} on {count(record.nfip.helene.claims)} claims here,
            and {postHelene.parcels} lots have had a demolition permit since.
          </p>
          <Link className="textlink" href="/storms#replay">
            Watch the water rise in 3D
          </Link>
        </div>
        <figure>
          <svg
            viewBox={`0 0 ${byYear.length * 10} 64`}
            role="img"
            aria-label={`Lots with a demolition permit each year, 2005 to 2026: about ${Math.round(baseline.perYear)} a year before Helene, ${byYear.find((r) => r.year === 2025)!.parcels} in 2025.`}
            preserveAspectRatio="none"
          >
            {byYear.map((r, i) => (
              <rect
                key={r.year}
                x={i * 10 + 2}
                width={6}
                y={64 - (r.parcels / top) * 60}
                height={(r.parcels / top) * 60}
                rx={1.5}
                className={r.year >= 2024 ? 'after' : ''}
              >
                <title>{`${r.year}: ${r.parcels}`}</title>
              </rect>
            ))}
          </svg>
          <figcaption>Lots with a demolition permit each year, 2005 to 2026</figcaption>
        </figure>
      </div>
    </section>
  )
}
