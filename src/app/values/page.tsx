import { insights } from '@/content/property-insights'
import { money, count, saleDate } from '@/content/property-values'
import { ValuesProvider } from '@/components/values/provider'
import { AddressSearch } from '@/components/values/search'
import { ParcelMap } from '@/components/values/parcel-map'
import { Dossier } from '@/components/values/dossier'
import { PriceChart } from '@/components/values/price-chart'
import { StreetLeaderboard, SpotlightChips } from '@/components/values/streets'
import { BoldFacts, Reveal } from '@/components/reveal'
import './values.css'

export const metadata = {
  title: 'Property values',
  description:
    'What homes on Davis Islands are worth: a map of every property, prices since 1924, value by street, and a lookup for any address.',
  alternates: { canonical: '/values' },
}

const { kpis, anchor1924, waterfront, repeat, helene, coverage } = insights
const { before, after } = helene
const change = (a: number, b: number) => ((b - a) / a) * 100
const signed = (v: number) => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%'
const real = (year: number) => insights.annual.find((r) => r.year === year)!.medianReal!
const billions = (v: number, digits: number) => '$' + (v / 1e9).toFixed(digits) + ' billion'
const millions = (v: number) => '$' + (v / 1e6).toFixed(2) + ' million'

export default function ValuesPage() {
  const sfChange = change(before.sfMedian, after.sfMedian)
  // What $1 million becomes over the median years between sales of a rebuilt lot, both ways.
  const held = repeat.teardown.years
  const kept = (1 + repeat.sameHouse.nominal / 100) ** held
  return (
    <ValuesProvider>
      <article className="values">
        <header className="valuesHero">
          <h1>Davis Islands property values</h1>
          <p className="valuesDeck">
            The county puts the whole island at {billions(kpis.value, 2)} in 2026. The typical house is
            worth {money(kpis.homeMedian)}. Look up any address to see its value and past sales.
          </p>
          <AddressSearch />
          <BoldFacts
            facts={[
              <>
                A house on the water is worth about{' '}
                <strong>{waterfront.multiple.toFixed(0) === '4' ? 'four times' : waterfront.multiple.toFixed(1) + ' times'}</strong>{' '}
                as much as one inland.
              </>,
              <>
                The land is worth <strong>{billions(kpis.land, 1)}</strong>, more than everything built on it.
              </>,
            ]}
          />
        </header>

        <section className="valuesSection" id="map" aria-labelledby="mapTitle">
          <div className="valuesIntro">
            <h2 id="mapTitle">Every property on the map</h2>
            <p>Pick a property to see what it is worth and what it has sold for.</p>
          </div>
          <ParcelMap />
        </section>

        <section className="valuesSection" id="history" aria-labelledby="historyTitle">
          <div className="valuesIntro">
            <h2 id="historyTitle">Prices on Davis Islands over 100 years</h2>
            <p>
              D. P. Davis sold the first lots for {millions(anchor1924.nominal)} on October 4, 1924. In
              today’s dollars, the typical house sold for about {money(real(1970))} in 1970 and {money(real(1999))} in
              1999. Prices nearly tripled by 2007, fell by half by 2011, and reached their highest point,{' '}
              {money(real(2024))}, in 2024.
            </p>
          </div>
          <PriceChart annual={insights.annual} anchor={anchor1924} />
        </section>

        <section className="valuesSection" id="dynamics" aria-label="Rebuilding and Hurricane Helene">
          <div className="dynamics">
          <article className="dynamicCard" aria-labelledby="appTitle">
            <h2 id="appTitle">How much a house gains</h2>
            <p>
              The same house sold again typically gains about <strong>{repeat.sameHouse.nominal.toFixed(1)}%</strong> a
              year, or {repeat.sameHouse.real.toFixed(1)}% after inflation. When the old house was torn down and a new one
              built, the property typically sold for{' '}
              <strong>{repeat.teardown.multiple.toFixed(0)} times</strong> what it did before. That includes what the new
              house cost to build.
            </p>
            <figure className="growth" aria-labelledby="growthCaption">
              <figcaption id="growthCaption">A $1 million purchase, sold {held.toFixed(1)} years later</figcaption>
              <div className="growthRow">
                <span className="growthLabel">Same house</span>
                <span className="growthTrack">
                  <span className="growthBar" style={{ width: (kept / repeat.teardown.multiple) * 100 + '%' }} />
                </span>
                <strong>{money(kept * 1e6)}</strong>
              </div>
              <div className="growthRow">
                <span className="growthLabel">Rebuilt</span>
                <span className="growthTrack">
                  <span className="growthBar accent" style={{ width: '100%' }} />
                </span>
                <strong>{money(repeat.teardown.multiple * 1e6)}</strong>
              </div>
            </figure>
          </article>

          <article className="dynamicCard" aria-labelledby="heleneTitle">
            <h2 id="heleneTitle">Prices since Hurricane Helene</h2>
            <p>
              Houses have sold for less since the storm in September 2024, and more properties change hands each month.
              Lots with a permit to tear down the house sell for more than they did.
            </p>
            <table className="beforeAfter">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="vSr">Measure</span>
                  </th>
                  <th scope="col">Two years before</th>
                  <th scope="col">Since</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">
                    Typical house <span className="delta">{signed(sfChange)}</span>
                  </th>
                  <td>{money(before.sfMedian)}</td>
                  <td>{money(after.sfMedian)}</td>
                </tr>
                <tr>
                  <th scope="row">Typical teardown lot</th>
                  <td>{money(before.demolition.median)}</td>
                  <td>{money(after.demolition.median)}</td>
                </tr>
                <tr>
                  <th scope="row">Sales a month</th>
                  <td>{before.perMonth.toFixed(1)}</td>
                  <td>{after.perMonth.toFixed(1)}</td>
                </tr>
              </tbody>
            </table>
          </article>
          </div>
        </section>

        <section className="valuesSection" id="streets" aria-labelledby="streetsTitle">
          <div className="valuesIntro">
            <h2 id="streetsTitle">Value by street</h2>
            <p>Every street with five or more houses. Pick one to see it on the map.</p>
          </div>
          <StreetLeaderboard streets={insights.streets} />
          <h3 className="spotTitle">Then and now: four addresses</h3>
          <SpotlightChips items={insights.spotlight} />
        </section>

        <section className="valuesSection method" aria-label="How these numbers are made">
          <Reveal label="How these numbers are made" id="method">
            <h3>Values</h3>
            <p>
              Values are the Hillsborough County Property Appraiser’s market values for 2026, as of January 1. They
              usually sit a little below what a house would sell for. The files were copied on{' '}
              {saleDate(coverage.taxRoll.slice(0, 10))} and cover {count(kpis.parcels)} properties. “Typical” on this page
              means the median: half are higher and half are lower.
            </p>
            <h3>Sales</h3>
            <p>
              Sales come from deeds recorded with the county from {coverage.salesFrom.slice(0, 4)} to{' '}
              {saleDate(coverage.salesTo)}. Of {count(coverage.sales)} deeds, {count(coverage.qualified)} are ordinary
              market sales, and only those are used for prices. Few sales before 1950 are in the county’s files, and some
              older deeds give only a month or a year. New deeds take two to four weeks to appear, so the latest month is
              incomplete.
            </p>
            <h3>Today’s dollars</h3>
            <p>
              Older prices are converted to 2026 dollars with the Consumer Price Index from the Bureau of Labor Statistics
              (CPI-U). The 1924 sale is multiplied by {anchor1924.multiplier.toFixed(2)}.
            </p>
            <h3>The same house, or a new one</h3>
            <p>
              The yearly gain compares {count(repeat.sameHouse.pairs)} pairs of sales of the same house. The rebuilt figure
              compares {count(repeat.teardown.pairs)} pairs of sales with a new house built in between. A large renovation
              counts as the same house unless the county changed its year built.
            </p>
            <h3>Before and after Helene</h3>
            <p>
              The {count(before.sales)} sales in the 24 months before the storm are compared with {count(after.sales)} sales
              from October 2024 to November 2026. Teardown lots are properties with a demolition permit issued after the
              storm: {before.demolition.n} sold before it and {after.demolition.n} after. Houses on ground that we estimate
              flooded sold for {money(before.flooded.median)} before and {money(after.flooded.median)} after. On ground
              that stayed dry the typical price rose from {money(before.dry.median)} to {money(after.dry.median)}, but only{' '}
              {before.dry.n} and {after.dry.n} houses sold there.
            </p>
            <h3>Waterfront, flood depth and older houses</h3>
            <p>
              A property counts as waterfront when its outline is within {waterfront.thresholdM} meters of the mapped
              shoreline. Flood depth during Helene is estimated from the East Bay tide gauge and the height of the ground on
              each lot. The “older house, mostly land value” group is houses built before 1995 where land is at least 70% of
              the value. Nearby sales are the three closest sales of the same kind of property since{' '}
              {saleDate(insights.compsSince)}.
            </p>
            <h3>Privacy</h3>
            <p>
              No owner, buyer or seller is named here. The county hides the address of {insights.withheld} properties, so
              they appear on the map as dashed outlines with no figures.
            </p>
          </Reveal>
        </section>
      </article>
      <Dossier medianPpsf={insights.medians.homePpsf} salesTo={coverage.salesTo} />
    </ValuesProvider>
  )
}
