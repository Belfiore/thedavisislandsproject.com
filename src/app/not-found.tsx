import Link from 'next/link'
export const metadata = {
  title: 'Page not found',
  description: 'There is no page at this address. It may have moved.',
}
export default function Missing() {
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
