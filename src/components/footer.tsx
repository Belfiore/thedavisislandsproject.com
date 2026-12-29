'use client'
// The site's footer, on every page. Its markup is plain and it keeps no state. It is a Client
// Component for one reason: what the root layout draws from the server must be drawn by nothing on
// the home page.
//
// Next's webpack build lists, for each page, the script each Client Component needs. A component
// that both the root layout and the home page draw from the server is listed with the home page's
// scripts, because the home page sits in the layout's folder and is read after it. Every page then
// fetched all of the home page's script, the Village's records and the catalog among it, to draw
// this footer's links and its invitation. Drawn from here, the links and the invitation are this
// file's own imports and come with the layout's script.
//
// So: the layout draws only the header, the fragment history and this footer from the server, and
// the home page must import none of the three.
import Link from 'next/link'
import { FooterInvite } from '@/community/invite'
import { Brand } from './brand'

// The footer's three groups. The share link (local edition only) and the map credit sit under them.
// The links are not prefetched. Otherwise the footer coming into view would fetch each one's page
// data and code, Explore's included, on any page read to the end; they load when followed instead.
const footerGroups: [string, [string, string][]][] = [
  [
    'Explore',
    [
      ['3D Map', '/explore'],
      ['The Village', '/village'],
      ['Places', '/places'],
      ['Self-guided tour', '/tour'],
      ['D. P. Davis Houses', '/houses'],
      ['Property Values', '/values'],
      ['Storms', '/storms'],
    ],
  ],
  [
    'Stories and archive',
    [
      ['Stories', '/stories'],
      ['Island Stories', '/stories/island'],
      ['Resident Stories', '/stories/residents'],
      ['Archive', '/archive'],
    ],
  ],
  [
    'The project',
    [
      ['About', '/about'],
      ['Historical Branding', '/branding'],
      ['The Project’s Visual Identity', '/about/branding'],
      ['Sources', '/sources'],
    ],
  ],
]
export function Footer() {
  return (
    <footer className="siteFooter">
      <div className="footTop">
        <div className="footBrand">
          <Brand inverse />
          <p>The history of Davis Islands in old photographs, maps and stories.</p>
        </div>
        <nav className="footNav" aria-label="Footer">
          {footerGroups.map(([title, links]) => (
            <div key={title}>
              <h2>{title}</h2>
              <ul>
                {links.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} prefetch={false}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="footBase">
        <FooterInvite />
        <a href="https://www.openstreetmap.org/copyright">Map data © OpenStreetMap contributors</a>
      </div>
    </footer>
  )
}
