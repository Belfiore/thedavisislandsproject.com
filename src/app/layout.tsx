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
import { FragmentHistory } from '@/components/fragment-history'
import { Footer } from '@/components/footer'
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
// The header, the fragment history and the footer are the only Client Components drawn from here,
// and the home page must draw none of them from the server: Next's webpack build would then list
// that component with the home page's scripts, and every page would fetch them (footer.tsx).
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
        <Footer />
      </body>
    </html>
  )
}
