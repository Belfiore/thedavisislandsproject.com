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
import type { Metadata, Viewport } from 'next'
import { Brand } from '@/components/brand'
import { FooterInvite } from '@/community/invite'
import Link from 'next/link'
const title = 'The Davis Islands Project'
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://davisislandsproject.com'),
  title: { default: title, template: '%s · ' + title },
  description:
    'An interactive atlas of Davis Islands in Tampa, Florida. Explore neighborhood landmarks, historic photographs and stories.',
  // The share image, favicon, Apple icon and manifest are the island identity's own files, by
  // Next's file conventions in this folder: opengraph-image.png, twitter-image.png, favicon.ico,
  // icon.svg, apple-icon.png and manifest.ts.
  openGraph: { siteName: title, type: 'website' },
  twitter: { card: 'summary_large_image' },
}
export const viewport: Viewport = { themeColor: '#114933' }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main">{children}</main>
        <footer>
          <Brand inverse />
          <FooterInvite />
          <Link href="/about">About the project</Link>
          <Link href="/sources">Sources</Link>
          <a href="https://www.openstreetmap.org/copyright">
            Map data © OpenStreetMap contributors
          </a>
        </footer>
      </body>
    </html>
  )
}
