import type { MetadataRoute } from 'next'

// The web app manifest of the island identity: its name, colours and icons, from public/brand.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'The Davis Islands Project',
    short_name: 'Davis Islands',
    description: 'An interactive atlas of Davis Islands in Tampa, Florida: landmarks, historic photographs and stories.',
    start_url: '/',
    display: 'standalone',
    theme_color: '#114933',
    background_color: '#F7F3E8',
    icons: [
      { src: '/brand/android-chrome-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
