import type { ReactNode } from 'react'
import { ViewSources } from '@/components/reveal'
import { stormSources } from '@/content/storm-copy'

/** "View sources" for one section of /storms, closed until a reader opens it. */
export function StormSources({ ids, children }: { ids: string[]; children?: ReactNode }) {
  return <ViewSources items={stormSources(ids)}>{children}</ViewSources>
}
