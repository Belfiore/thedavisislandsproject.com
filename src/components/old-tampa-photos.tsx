import { eventDate } from '@/content/event-records'
import { ArrowUpRight } from 'lucide-react'
import { entriesFor, eventsForLandmark, otpSource, type LocationKey, type OtpEntry } from '@/content/old-tampa-photos'
import { otpNote } from '@/content/place-copy'
import Link from 'next/link'

function EntryList({ entries }: { entries: OtpEntry[] }) {
  return (
    <ul className="otpList">
      {entries.map((e) => (
        <li key={e.id} data-otp-id={e.id}>
          <a href={e.page_url} target="_blank" rel="noreferrer">
            {e.title} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
          <small>
            {eventDate(e.date_label)} · {e.credit}
          </small>
          {e.note && <p>{otpNote(e)}</p>}
          {e.open_archive.length > 0 && (
            <ul className="otpArchive">
              {e.open_archive.map((p) => (
                <li key={p.asset_id}>
                  <a href={p.source_url} target="_blank" rel="noreferrer">
                    Open archive: {p.caption} <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                  <small>{p.credit_line}</small>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}

/** Linked Old Tampa Photos entries for one location. Images are not shown. */
export function OldTampaPhotos({ heading = 'Old Tampa Photos', ...key }: LocationKey & { heading?: string }) {
  const entries = entriesFor(key)
  const events = key.landmark ? eventsForLandmark(key.landmark) : []
  if (!entries.length && !events.length) return null
  return (
    <section className="otpBlock" aria-labelledby="otp-heading" data-otp-location>
      <h3 id="otp-heading">{heading}</h3>
      <p className="otpLead">
        These links open the photographs on the Old Tampa Photos site.
        {otpSource && (
          <>
            {' '}
            <a href={otpSource.index_url} target="_blank" rel="noreferrer">
              See all their Davis Islands photographs <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </>
        )}
      </p>
      {entries.length > 0 && <EntryList entries={entries} />}
      {events.length > 0 && (
        <ul className="otpEvents">
          {events.map((ev) => (
            <li key={ev.id}>
              <Link href={'/places/' + ev.slug}>
                {ev.name} · {eventDate(ev.date_label)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
