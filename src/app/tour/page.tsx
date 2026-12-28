import type { Metadata, Viewport } from 'next'
import { Tour } from '@/components/tour/tour'
import { distance, routeOf, wholeTime } from '@/content/tour'
// The photo viewer's own rules, which come before the tour's.
import '@/components/gallery/gallery.css'
import './tour.css'

const walk = routeOf('walk')
export const metadata: Metadata = {
  title: 'Walking tour',
  description: `A walking tour of Davis Islands, Tampa, for your phone: ${walk.stops.length} stops, ${distance(walk.metres)}, about ${wholeTime(walk)}. Where to stand, what to look for, old photographs of each place and the way to the next one.`,
  alternates: { canonical: '/tour' },
}
// The tour's bottom bar keeps clear of the phone's own (env(safe-area-inset-bottom) in tour.css).
export const viewport: Viewport = { themeColor: '#114933', viewportFit: 'cover' }

export default function TourPage() {
  return <Tour />
}
