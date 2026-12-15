import { Suspense } from 'react'
import Atlas from '@/atlas/atlas'
import Link from 'next/link'
export const metadata = { title: 'Explore the island', alternates: { canonical: '/explore' } }
export default function Page() {
  return (
    <Suspense
      fallback={
        <p className="wrap">
          Loading the atlas… <Link href="/places">Browse the directory</Link>
        </p>
      }
    >
      <Atlas />
    </Suspense>
  )
}
