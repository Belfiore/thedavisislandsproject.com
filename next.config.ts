import type { NextConfig } from 'next'
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // The browser tests run two servers from one build. Each needs its own output directory,
  // or a page regenerated on the fixture server is what the hosted server then serves, so each
  // serves a copy of .next named in NEXT_DIST_DIR (playwright.config.ts). Builds leave it unset.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // The Google Maps Embed key, from the environment only. It appears in the page by design (an
  // embed's address carries it), so restrict it to the site's addresses in Google Cloud.
  env: { GOOGLE_EMBED_KEY: process.env.GOOGLE_EMBED_KEY ?? '' },
  outputFileTracingRoot: process.cwd(),
  outputFileTracingExcludes: { '/*': ['./.local/**/*'] },
  // The Resident Stories tab is its own page; this older form of its address still works.
  async redirects() {
    return [
      {
        source: '/stories',
        has: [{ type: 'query', key: 'tab', value: 'residents' }],
        destination: '/stories/residents',
        permanent: false,
      },
    ]
  },
}
export default config
