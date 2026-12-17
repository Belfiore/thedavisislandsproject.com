import { placeBySlug } from '@/content/records'
import { Contribute } from '@/community/contribute'
import { localOnly, localTitle } from '@/community/local'
export const generateMetadata = localTitle({
  title: 'Share a memory',
  alternates: { canonical: '/community' },
})
export default async function Community({
  searchParams,
}: {
  searchParams: Promise<{ place?: string; kind?: string }>
}) {
  await localOnly()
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
