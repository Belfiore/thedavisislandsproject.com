import { insights } from '@/content/property-insights'
import { money, count, saleDate } from '@/content/property-values'
import { ValuesProvider } from '@/components/values/provider'
import { AddressSearch } from '@/components/values/search'
import { ParcelMap } from '@/components/values/parcel-map'
import { Dossier } from '@/components/values/dossier'
import { PriceChart } from '@/components/values/price-chart'
import { StreetLeaderboard, SpotlightChips } from '@/components/values/streets'
import './values.css'

export const metadata = {
  title: 'Property values',
  description:
    'What Davis Islands is worth: every parcel’s 2026 county value on one map, ninety years of recorded sales, and the record of any address on the island.',
  alternates: { canonical: '/values' },
}

const { kpis, anchor1924, waterfront, repeat, helene, coverage } = insights
const { before, after } = helene
const change = (a: number, b: number) => ((b - a) / a) * 100
const signed = (v: number) => (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%'
const real = (year: number) => insights.annual.find((r) => r.year === year)!.medianReal!

export default function ValuesPage() {
  const sfChange = change(before.sfMedian, after.sfMedian)
  // What $1 million becomes over the teardown pairs' median holding period, both ways.
  const held = repeat.teardown.years
  const kept = (1 + repeat.sameHouse.nominal / 100) ** held
  return (
    <ValuesProvider>
      <article className="values">
        <header className="valuesHero">
          <p className="eyebrow">Property values · 1924 to 2026</p>
          <h1>The ${(kpis.value / 1e9).toFixed(2)} Billion Island</h1>
          <p className="valuesDeck">
            On October 4, 1924, D. P. Davis sold {money(anchor1924.nominal)} of lots on two dredged mudflats in a single day:{' '}
            ${(anchor1924.real / 1e6).toFixed(2)}M in 2026 dollars, about what the island’s most valuable house alone is worth now. A century
            later the county values its {count(kpis.parcels)} parcels at {money(kpis.value)}, and more than half of that is the
            land Davis pumped up from the bay.
          </p>
          <ul className="valuesStats">
            <li>
              <span className="statFigure">{money(kpis.value)}</span>
              <span className="statName">Total market value</span>
              <span className="statSub">{Math.round(kpis.landShare)}% of it land</span>
            </li>
            <li>
              <span className="statFigure">{money(kpis.homeMedian)}</span>
              <span className="statName">Median single-family home</span>
              <span className="statSub">${Math.round(kpis.homePpsf)} per sq ft</span>
            </li>
            <li>
              <span className="statFigure">{waterfront.multiple.toFixed(2)}×</span>
              <span className="statName">Waterfront premium</span>
              <span className="statSub">
                {money(waterfront.waterfront.median)} on the water, {money(waterfront.interior.median)} inland
              </span>
            </li>
          </ul>
          <AddressSearch />
        </header>

        <section className="valuesSection" id="map" aria-labelledby="mapTitle">
          <div className="valuesIntro">
            <h2 id="mapTitle">Every parcel, valued</h2>
            <p>
              The county’s 2026 market value for each lot on the island. Pick a parcel, or search above, to open its record.
            </p>
          </div>
          <ParcelMap />
        </section>

        <section className="valuesSection" id="history" aria-labelledby="historyTitle">
          <div className="valuesIntro">
            <p className="eyebrow">
              {coverage.salesFrom.slice(0, 4)} to {coverage.salesTo.slice(0, 4)} · {count(coverage.qualified)} qualified sales
            </p>
            <h2 id="historyTitle">90 years of island prices</h2>
            <p>
              In 2026 dollars, the typical house sale crept from about {money(real(1970))} in 1970 to {money(real(1999))}{' '}
              by 1999. It then nearly tripled by 2007 ({money(real(2007))}), fell by half by 2011 ({money(real(2011))}) and
              peaked at {money(real(2024))} in 2024, the year of Helene.
            </p>
          </div>
          <PriceChart annual={insights.annual} anchor={anchor1924} />
        </section>

        <section className="valuesSection" id="dynamics" aria-labelledby="dynamicsTitle">
          <div className="valuesIntro">
            <h2 id="dynamicsTitle">Two forces in the market</h2>
          </div>
          <div className="dynamics">
            <article className="dynamicCard" aria-labelledby="appTitle">
              <p className="eyebrow">Repeat sales of the same lot</p>
              <h3 id="appTitle">Appreciation, or a teardown</h3>
              <div className="pair">
                <div>
                  <span className="vFigure">{repeat.sameHouse.nominal.toFixed(2)}%</span>
                  <span className="figureName">a year, same house</span>
                  <span className="figureSub">
                    {repeat.sameHouse.real.toFixed(2)}% after inflation · {count(repeat.sameHouse.pairs)} pairs
                  </span>
                </div>
                <div>
                  <span className="vFigure accent">{repeat.teardown.multiple.toFixed(2)}×</span>
                  <span className="figureName">torn down and rebuilt</span>
                  <span className="figureSub">
                    median jump · {count(repeat.teardown.pairs)} pairs
                  </span>
                </div>
              </div>
              <figure className="growth" aria-labelledby="growthCaption">
                <figcaption id="growthCaption">
                  $1 million, sold again {held.toFixed(1)} years later (the teardown pairs’ median wait)
                </figcaption>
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
              <p className="cardNote">
                The rebuilt figure includes what the new house cost to build. A renovation that leaves the county’s year built
                alone counts as the same house.
              </p>
            </article>

            <article className="dynamicCard" aria-labelledby="heleneTitle">
              <p className="eyebrow">
                Since Hurricane Helene · Oct 2024 to Nov 2026, against the 24 months before
              </p>
              <h3 id="heleneTitle">More sales, lower prices</h3>
              <dl className="beforeAfter">
                <div>
                  <dt>Qualified sales a month</dt>
                  <dd>
                    <span className="was">{before.perMonth.toFixed(2)}</span>
                    <span className="arrow" aria-label="to">→</span>
                    <strong>{after.perMonth.toFixed(2)}</strong>
                  </dd>
                </div>
                <div>
                  <dt>Median single-family sale</dt>
                  <dd>
                    <span className="was">{money(before.sfMedian)}</span>
                    <span className="arrow" aria-label="to">→</span>
                    <strong>{money(after.sfMedian)}</strong>
                    <span className="delta">{signed(sfChange)}</span>
                  </dd>
                </div>
                <div>
                  <dt>Lots with a demolition permit, sold</dt>
                  <dd>
                    <strong>{after.demolition.n}</strong>
                    <span className="vUnit">at a median {money(after.demolition.median)}</span>
                  </dd>
                </div>
              </dl>
              <p className="cardNote">
                Houses on ground the model floods sold for a median {money(after.flooded.median)} after the storm (
                {after.flooded.n} sales), down from {money(before.flooded.median)}. On the dry ground the median rose to{' '}
                {money(after.dry.median)}, but that is {after.dry.n} sales, too few to read much into. Builders are paying for the
                cleared lots: the demolition-permit lots sold for more after the storm than before ({money(before.demolition.median)}, {before.demolition.n} sales).
              </p>
            </article>
          </div>
        </section>

        <section className="valuesSection" id="streets" aria-labelledby="streetsTitle">
          <div className="valuesIntro">
            <h2 id="streetsTitle">Street by street</h2>
            <p>
              {insights.streets.length} streets with five or more houses, by the county’s 2026 values. Pick a street to see it on
              the map.
            </p>
          </div>
          <StreetLeaderboard streets={insights.streets} />
          <h3 className="spotTitle">Long price ladders</h3>
          <SpotlightChips items={insights.spotlight} />
        </section>

        <section className="valuesSection method" id="method" aria-labelledby="methodTitle">
          <h2 id="methodTitle">How these numbers are made</h2>
          <div className="methodGrid">
            <div>
              <h3>
                <span className="vTag tagRecord">Official record</span>
              </h3>
              <p>
                Values are the Hillsborough County Property Appraiser’s 2026 roll ({coverage.taxRoll.slice(0, 10)} snapshot),
                market value as of January 1, 2026, the just value of Florida Statutes §193.011. It usually sits a little below
                what a house would fetch at closing. Sales are the county’s recorded deeds from {coverage.salesFrom.slice(0, 4)} to{' '}
                {saleDate(coverage.salesTo)}: {count(coverage.sales)} in all, {count(coverage.qualified)} of them qualified
                arm’s-length sales. Deeds reach the county two to four weeks after they are recorded, so the latest month is
                incomplete. Older deeds carry only a month or a year, and are shown that way.
              </p>
            </div>
            <div>
              <h3>
                <span className="vTag tagCpi">BLS CPI-U</span>
              </h3>
              <p>
                2026 dollars use the Bureau of Labor Statistics’ consumer price index for all urban consumers (CPIAUCNS),
                annual averages, with 2026 averaged from January to November. The 1924 sale is multiplied by{' '}
                {anchor1924.multiplier.toFixed(2)}.
              </p>
            </div>
            <div>
              <h3>
                <span className="vTag tagModel">Modeled estimate</span>
              </h3>
              <p>
                Waterfront means a parcel outline within {waterfront.thresholdM} m of the mapped shoreline. Helene flood depth
                is the East Bay gauge’s peak over each lot’s median lidar ground, not a surveyed mark. The teardown signal flags
                houses built before 1995 whose land is 70% or more of their value. Nearby sales are the three closest qualified
                sales of the same kind of property since {saleDate(insights.compsSince)}.
              </p>
            </div>
            <div>
              <h3>Privacy</h3>
              <p>
                No owner, buyer or seller is named anywhere on this page, and no deed number is published. The{' '}
                {insights.withheld} parcels the county lists without an address, as it does for homes whose address is exempt
                from disclosure, are drawn as blank outlines with no figures. This page never contacts the county: it is built
                from files fetched by the project’s research, and it holds no listings, asking prices or automated estimates.
              </p>
            </div>
          </div>
        </section>
      </article>
      <Dossier medianPpsf={insights.medians.homePpsf} salesTo={coverage.salesTo} />
    </ValuesProvider>
  )
}
