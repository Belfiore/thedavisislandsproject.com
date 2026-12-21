import type { NextConfig } from 'next'
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // The Google Maps Embed key, from the environment only. It appears in the page by design (an
  // embed's address carries it), so restrict it to the site's addresses in Google Cloud.
  env: { GOOGLE_EMBED_KEY: process.env.GOOGLE_EMBED_KEY ?? '' },
  outputFileTracingRoot: process.cwd(),
  outputFileTracingExcludes: { '/*': ['./.local/**/*'] },
  // The Resident Stories tab is its own page; this older form of its address still works.
  async redirects() {
    return [
      // The Village is a view of the one map. Its address stays: /village opens the view, and the
      // query it carries (building, walk, m, year) is passed through. Temporary, so the owner can
      // still choose to make /village the view's own address again.
      {
        source: '/village',
        destination: '/explore?view=village',
        permanent: false,
      },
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
