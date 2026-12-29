import { record, feet, overTide, percent, dollars, count } from '@/content/storms'
import { ScrollRegion } from '@/components/scroll-region'

const { nfip, flood } = record
const levelMax = 8
const claimsMax = Math.max(...nfip.ladder.map((s) => s.claims))

/** Each storm's peak at East Bay beside the island's flood insurance claims. */
export function ClaimsLadder() {
  return (
    <figure className="ladder">
      <figcaption id="ladderCaption">High water and flood claims, storm by storm</figcaption>
      {/* On a phone the cells fold so that the table fits. If it still runs off the side, only the table scrolls,
          and a keyboard can reach it (ScrollRegion). */}
      <ScrollRegion className="ladderScroll" labelledBy="ladderCaption">
        <table aria-labelledby="ladderCaption">
          <thead>
            <tr>
              <th scope="col">Storm</th>
              <th scope="col">
                High water <small>above a normal high tide</small>
              </th>
              <th scope="col">
                Island under water <small>estimate</small>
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
                        style={{ left: (overTide(flood.ground.median) / levelMax) * 100 + '%' }}
                      />
                      <span
                        className="fill water"
                        style={{ width: (Math.max(0, overTide(s.level)) / levelMax) * 100 + '%' }}
                      />
                    </span>
                  </span>
                  {feet(overTide(s.level), 1)}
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
      </ScrollRegion>
      <p className="chartNote">
        The thin mark on each water bar is the typical height of the island’s ground,{' '}
        {feet(overTide(flood.ground.median), 1)} above a normal high tide. Milton’s{' '}
        {nfip.milton.claims} claims came from rain: as it passed, the bay was draining.
      </p>
    </figure>
  )
}

/** Helene's claims in each of the island's six census block groups, against the policies in force that day. */
export function BlockGroups() {
  const rows = nfip.blockGroups.map((b) => ({ ...b, rate: b.claims / b.policies }))
  const top = Math.max(...rows.map((r) => r.rate))
  return (
    <details className="tableView">
      <summary>Helene claims by census block group</summary>
      <figure className="ladder">
        <figcaption id="groupsCaption">
          Helene claims and the flood policies in force on September 26, 2024
        </figcaption>
        <ScrollRegion className="ladderScroll" labelledBy="groupsCaption">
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
                        <span
                          className="fill claims"
                          style={{ width: (b.rate / top) * 100 + '%' }}
                        />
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
        </ScrollRegion>
        <p className="chartNote">
          One building can carry several policies, so these are rates of claims, not of houses.
        </p>
      </figure>
    </details>
  )
}
