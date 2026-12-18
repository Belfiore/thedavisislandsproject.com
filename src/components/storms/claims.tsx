import { record, feet, percent, dollars, count } from '@/content/storms'
import { LayerTag } from './common'

const { nfip, flood } = record
const levelMax = 9
const claimsMax = Math.max(...nfip.ladder.map((s) => s.claims))

/** Each storm's peak at East Bay beside the island's flood-insurance claims. */
export function ClaimsLadder() {
  return (
    <figure className="ladder">
      <figcaption id="ladderCaption">
        Peak water at East Bay against the island’s NFIP flood claims
      </figcaption>
      <table aria-labelledby="ladderCaption">
        <thead>
          <tr>
            <th scope="col">Storm</th>
            <th scope="col">
              Peak water <small>ft NAVD88</small>
            </th>
            <th scope="col">
              Land reached <small>4 m map</small>
            </th>
            <th scope="col">Claims</th>
            <th scope="col">Paid</th>
          </tr>
        </thead>
        <tbody>
          {nfip.ladder.map((s) => (
            <tr key={s.name} className={s.name === 'Helene' ? 'lead' : ''}>
              <th scope="row">
                {s.name} <small>{s.year}</small>
              </th>
              <td>
                <span className="inlineBar" aria-hidden>
                  <span className="track">
                    <span
                      className="median"
                      style={{ left: (flood.ground.median / levelMax) * 100 + '%' }}
                    />
                    <span
                      className="fill water"
                      style={{ width: (Math.max(0, s.level) / levelMax) * 100 + '%' }}
                    />
                  </span>
                </span>
                {feet(s.level)}
              </td>
              <td>{percent(s.share, s.share < 0.1 ? 1 : 0)}</td>
              <td>
                <span className="inlineBar" aria-hidden>
                  <span className="track">
                    <span
                      className="fill claims"
                      style={{
                        width: Math.max(s.claims ? 0.6 : 0, (s.claims / claimsMax) * 100) + '%',
                      }}
                    />
                  </span>
                </span>
                {count(s.claims)}
              </td>
              <td>{dollars(s.paid)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="chartNote">
        The thin mark on each water bar is the island’s median ground, {feet(flood.ground.median)}.
        Peaks are from NOAA’s verified six-minute record at East Bay, except Eta (2020), which is
        the City of Tampa’s reading. Milton’s peak came the morning before it arrived; as it passed,
        the bay fell to{' '}
        {feet(
          record.peaks.find((p) => p.storm === 'milton' && p.station === record.islandGauge)!.min,
        )}
        , so the island’s {nfip.milton.claims} claims that night came from rain, not from the bay.
        Claims are for census tract 54.01, which is exactly the island.{' '}
        <LayerTag layer="measured" /> <LayerTag layer="modeled" /> <LayerTag layer="recorded" />
      </p>
    </figure>
  )
}

/** Helene's claims in each of the island's six census block groups, against the policies in force that day. */
export function BlockGroups() {
  const rows = nfip.blockGroups.map((b) => ({ ...b, rate: b.claims / b.policies }))
  const top = Math.max(...rows.map((r) => r.rate))
  return (
    <figure className="ladder">
      <figcaption id="groupsCaption">
        Helene claims against flood policies in force on September 26, 2024
      </figcaption>
      <table aria-labelledby="groupsCaption">
        <thead>
          <tr>
            <th scope="col">Block group</th>
            <th scope="col">Policies</th>
            <th scope="col">Claims</th>
            <th scope="col">Claims per 100 policies</th>
            <th scope="col">Paid</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.blockGroup}>
              <th scope="row">
                {b.blockGroup.slice(-1)} <small className="longId">{b.blockGroup}</small>
              </th>
              <td>{count(b.policies)}</td>
              <td>{count(b.claims)}</td>
              <td>
                <span className="inlineBar" aria-hidden>
                  <span className="track">
                    <span className="fill claims" style={{ width: (b.rate / top) * 100 + '%' }} />
                  </span>
                </span>
                {Math.round(b.rate * 100)}
              </td>
              <td>{dollars(b.paid)}</td>
            </tr>
          ))}
          <tr className="total">
            <th scope="row">Island</th>
            <td>{count(nfip.policiesInForce)}</td>
            <td>{count(nfip.helene.claims)}</td>
            <td>{Math.round((nfip.helene.claims / nfip.policiesInForce) * 100)}</td>
            <td>{dollars(nfip.helene.paid)}</td>
          </tr>
        </tbody>
      </table>
      <p className="chartNote">
        A claim is filed against a policy, and a building with several units can carry several
        policies, so these are rates of claims, not of houses. Policies that filed no claim, and
        owners with no flood policy at all, are not counted here. In the rest of ZIP code 33606, off
        the island, Helene brought {nfip.heleneNearby.claims} claims. <LayerTag layer="recorded" />
      </p>
    </figure>
  )
}
