// A Google Street View as the site names one, and the addresses that show it. No data is imported
// here, so a Client Component that draws a view (src/components/village-parts.tsx) can use it
// without bringing the Village's records into the browser bundle. village-media.ts gives each of
// these again under its own name, for the code that reads the records anyway.

export type StreetViewRef = {
  pano_id: string
  /** Degrees from north, from the camera to the building. Missing where none was computed. */
  heading: number | null
  pitch: number
  fov: number
  /** "2025-12" */
  capture_month: string
  angle?: string
}

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "2025-12" reads as "December 2025". */
export function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number)
  return m ? `${monthNames[m - 1]} ${y}` : String(y)
}
export const streetCaption = (sv: StreetViewRef) => `Google Street View, ${monthLabel(sv.capture_month)}`

/**
 * The Embed API key. It comes only from the environment, set at build time (next.config.ts), and is
 * never committed. An embed key is visible in the page by design: restrict it to the site's
 * addresses in Google Cloud. Without one, a Street View is a link to Google Maps instead.
 */
export const embedKey = process.env.GOOGLE_EMBED_KEY ?? ''
/** The Google Maps Embed API in Street View mode. This API is free; the Static API is never called. */
export function embedUrl(sv: StreetViewRef, key = embedKey) {
  if (!key) return null
  const q = new URLSearchParams({ key, pano: sv.pano_id })
  if (sv.heading != null) q.set('heading', String(sv.heading))
  q.set('pitch', String(sv.pitch))
  q.set('fov', String(sv.fov))
  return 'https://www.google.com/maps/embed/v1/streetview?' + q
}
/** The same view in Google Maps, for a reader without the embed. */
export function panoUrl(sv: StreetViewRef) {
  const q = new URLSearchParams({ api: '1', map_action: 'pano', pano: sv.pano_id })
  if (sv.heading != null) q.set('heading', String(sv.heading))
  q.set('pitch', String(sv.pitch))
  q.set('fov', String(sv.fov))
  return 'https://www.google.com/maps/@?' + q
}
