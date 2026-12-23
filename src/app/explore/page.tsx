import { Suspense } from 'react'
import Atlas from '@/atlas/atlas'
import Link from 'next/link'
import { memoryIndex } from '@/resident-stories/queries'
import { landmarkMemories, villageMemories } from '@/resident-stories/memory-maps'
export const metadata = {
  title: 'Explore the island',
  description:
    'A 3D map of Davis Islands from the 1879 chart to today, with its landmarks, events, buildings and historic photographs.',
  alternates: { canonical: '/explore' },
}
// Static. Which landmarks and Village buildings have resident stories comes from the shared story
// cache, refreshed on every publish. The Village is a view of this page (`?view=village`) and keeps
// its own address at /village, so search results can describe the Village rather than the island map.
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
