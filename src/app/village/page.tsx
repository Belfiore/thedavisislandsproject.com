import { Suspense } from 'react'
import Atlas from '@/atlas/atlas'
import Link from 'next/link'
import { memoryIndex } from '@/resident-stories/queries'
import { landmarkMemories, villageMemories } from '@/resident-stories/memory-maps'

export const metadata = {
  title: 'The Village',
  description:
    'The Village on East Davis Boulevard, building by building and year by year from 1925 to today, with the businesses recorded at each address.',
  alternates: { canonical: '/village' },
}
// The Village keeps its own address so search results and shared links describe East Davis, not the
// island map. The same atlas still opens as a view at /explore?view=village.
export const revalidate = 600

export default async function Page() {
  const index = await memoryIndex()
  const memories = index.available
    ? { landmarks: landmarkMemories(index.byRef), buildings: villageMemories(index.byRef) }
    : undefined
  return (
    <Suspense
      fallback={
        <p className="wrap">
          Loading the atlas… <Link href="/places">Browse the directory</Link>
        </p>
      }
    >
      <Atlas memories={memories} />
    </Suspense>
  )
}
