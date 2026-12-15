import Link from 'next/link'
export default function Missing() {
  return (
    <section className="wrap collection">
      <h1>Page not found</h1>
      <Link className="primary" href="/places">
        Browse places
      </Link>
    </section>
  )
}
