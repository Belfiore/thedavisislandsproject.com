import '@fontsource-variable/newsreader/standard.css'
import '@fontsource-variable/newsreader/standard-italic.css'
import '@fontsource-variable/dm-sans'
import './globals.css'
// The site's one photo viewer (components/viewer), used by /branding, /archive and the Village.
import '@/components/viewer/viewer.css'
// Accounts, Resident Stories, the story editor and moderation.
import '@/components/resident-stories/resident-stories.css'
import '@/components/old-tampa-photos.css'
import { Header } from '@/components/header'
import { searchCatalog } from '@/components/header-search'
import type { Metadata, Viewport } from 'next'
import { Brand } from '@/components/brand'
import { FooterInvite } from '@/community/invite'
import { FragmentHistory } from '@/components/fragment-history'
import Link from 'next/link'
const title = 'The Davis Islands Project'
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://davisislandsproject.com'),
  title: { default: title, template: '%s · ' + title },
  description:
    'The history of Davis Islands in Tampa, Florida: old photographs, a 3D map, stories, residents’ memories, property values and storms.',
  // The share image, favicon, Apple icon and manifest are the island identity's own files, by
  // Next's file conventions in this folder: opengraph-image.png, twitter-image.png, favicon.ico,
  // icon.svg, apple-icon.png and manifest.ts.
  openGraph: { siteName: title, type: 'website' },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#114933' }
// What the header's search lists before anything is typed: every place and every Island Story.
// Worked out here, on the server, because the header is in every page's first load and the catalog
// must not be. The header fetches the catalog's search itself when Search is first used.
const unsearched = searchCatalog('')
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
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <FragmentHistory />
        <Header unsearched={unsearched} />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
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
      </body>
    </html>
  )
}
