import { photograph } from '@/content/photographs'
import { Print } from './print'
export function ArchiveImage({ id, eager = false }: { id: number; eager?: boolean }) {
  const item = photograph(id)
  return <Print src={item.image} alt={item.title} eager={eager} />
}
