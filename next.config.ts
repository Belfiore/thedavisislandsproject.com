import type { NextConfig } from 'next'
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // The Google Maps Embed key, from the environment only. It appears in the page by design (an
  // embed's address carries it), so restrict it to the site's addresses in Google Cloud.
  env: { GOOGLE_EMBED_KEY: process.env.GOOGLE_EMBED_KEY ?? '' },
  outputFileTracingRoot: process.cwd(),
  outputFileTracingExcludes: { '/*': ['./.local/**/*'] },
}
export default config
