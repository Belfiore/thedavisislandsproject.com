import type { Metadata } from 'next'
import { TourGuide } from '@/components/tour/guide'
import './tour.css'

export const metadata: Metadata = {
  title: 'Self-guided tour',
  description:
    'A phone-ready historic tour of Davis Islands: 18 stops on a full island loop by golf cart or car, or 14 stops on foot through the historic core.',
  alternates: { canonical: '/tour' },
}

export default function TourPage() {
  return <TourGuide />
}
