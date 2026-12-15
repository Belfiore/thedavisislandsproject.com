import { Suspense } from 'react'
import Atlas from '@/atlas/atlas'
import Link from 'next/link'
export const metadata = { title: 'The Village', alternates: { canonical: '/village' } }
export default function Page() {
  return (
    <Suspense
      fallback={
        <p className="wrap">
          Loading the atlas… <Link href="/places">Browse the directory</Link>
        </p>
      }
    >
      <Atlas village />
    </Suspense>
  )
}
