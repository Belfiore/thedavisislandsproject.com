import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

/** Where a page sits under its section: ordinary links, the last item the page itself. */
export function Crumbs({ trail, here }: { trail: [label: string, href: string][]; here: string }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {trail.map(([label, href]) => (
          <li key={href}>
            <Link href={href}>{label}</Link>
            <ChevronRight size={14} aria-hidden="true" />
          </li>
        ))}
        <li aria-current="page">{here}</li>
      </ol>
    </nav>
  )
}
