import { Suspense } from 'react'
import Atlas from '@/atlas/atlas'
import Link from 'next/link'
import { memoryIndex } from '@/resident-stories/queries'
import { villageMemories } from '@/resident-stories/memory-maps'
export const metadata = {
  title: 'The Village',
  description:
    'The Village on East Davis Boulevard, building by building and year by year from 1925 to today, with the businesses recorded at each address.',
  alternates: { canonical: '/village' },
}
// Static. Which buildings and businesses have resident stories comes from the shared story cache, refreshed on every publish.
export const revalidate = 600

export default async function Page() {
  const index = await memoryIndex()
  const memories = index.available ? { buildings: villageMemories(index.byRef) } : undefined
  return (
    <Suspense
      fallback={
        <p className="wrap">
          Loading the atlas… <Link href="/places">Browse the directory</Link>
        </p>
      }
    >
      <Atlas village memories={memories} />
    </Suspense>
  )
}
