import type { NextConfig } from 'next'
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  outputFileTracingRoot: process.cwd(),
  outputFileTracingExcludes: { '/*': ['./.local/**/*'] },
}
export default config
