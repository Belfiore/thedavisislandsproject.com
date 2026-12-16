import { placeBySlug } from '@/content/records'
import { Contribute } from '@/community/contribute'
export const metadata = { title: 'Share a memory', alternates: { canonical: '/community' } }
export default async function Community({
  searchParams,
}: {
  searchParams: Promise<{ place?: string; kind?: string }>
}) {
  const query = await searchParams
  const p = placeBySlug(query.place ?? '')
  return (
    <Contribute
      key={(p?.id ?? '') + query.kind}
      initialPlace={p?.id ?? ''}
      initialKind={query.kind === 'correction' ? 'correction' : 'memory'}
    />
  )
}
