import type { ReactNode } from 'react'
import '@/components/gallery/gallery.css'
import '@/components/creation/creation.css'
import '@/components/after-1945/after-1945.css'

export default function SeriesLayout({ children }: { children: ReactNode }) {
  return <div className="after1945">{children}</div>
}
