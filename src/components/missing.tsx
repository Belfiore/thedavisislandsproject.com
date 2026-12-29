'use client'
// What a reader sees at an address that has no page (app/not-found.tsx). Next sends it with every
// page, ready to show, so it keeps the root layout's rule (footer.tsx): drawn from the server it
// would name next/link, which the home page names too, and every page that draws no link of its
// own from the server would fetch the home page's script for it. Drawn from here, the links are
// this file's own.
import Link from 'next/link'

export function Missing() {
  return (
    <section className="wrap collection">
      <h1>Page not found</h1>
      <p className="notFoundText">There is no page at this address. It may have moved.</p>
      <div className="actions">
        <Link className="primary" href="/places">
          Browse places
        </Link>
        <Link className="secondary" href="/">
          Go to the homepage
        </Link>
      </div>
    </section>
  )
}
