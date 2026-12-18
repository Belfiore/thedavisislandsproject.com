import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { record, peak, feet, percent, count, dollars } from '@/content/storms'

const { byYear, baseline, postHelene } = record.demolitions
const top = Math.max(...byYear.map((r) => r.parcels))

/** The home page's pointer to /storms: Helene in three figures and the teardowns that followed. */
export function HomeStorms() {
  const helene = peak('helene')!
  const atPeak = record.flood.levels.find((l) => l.level === 8.054)!
  return (
    <section className="wrap featured homeStorms" aria-labelledby="home-storms">
      <div className="sectionHead">
        <h2 id="home-storms">Storms and surge</h2>
        <Link href="/storms">
          See the storm record <ArrowRight size={18} />
        </Link>
      </div>
      <div className="homeStormsBody">
        <div>
          <p className="homeStormsLead">
            On the night of September 26, 2024, Hurricane Helene pushed Hillsborough Bay to{' '}
            {feet(helene.max)} at the East Bay gauge and, by the project’s flood model, over{' '}
            {percent(atPeak.share)} of the island’s land. Then came{' '}
            {count(record.nfip.helene.claims)} flood claims, {dollars(record.nfip.helene.paid)} in
            payments and the teardowns.
          </p>
          <Link className="textlink" href="/storms">
            Explore the surge, the tracks and the rebuild
          </Link>
        </div>
        <figure>
          <svg
            viewBox={`0 0 ${byYear.length * 10} 64`}
            role="img"
            aria-label={`Parcels with a demolition permit each year, 2005 to 2026: about ${Math.round(baseline.perYear)} a year before Helene, ${byYear.find((r) => r.year === 2025)!.parcels} in 2025.`}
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
          <figcaption>
            Demolition permits a year, 2005 to 2026 · {postHelene.parcels} lots since Helene
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
