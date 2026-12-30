// Rights-cleared photographs compiled from every research catalog by
// scripts/compile-photo-archive.mjs. Pictures load from the repository that holds them.
import data from './photo-archive.generated.json'

export type ArchivePhoto = {
  asset_id: string
  title: string
  date: string
  year: number | null
  /** What the library that holds it says about the date, where that differs from ours. */
  date_note?: string
  creator: string
  repository: string
  rights_status: string
  licence: { name: string; href: string }
  credit_line: string
  image_url: string
  thumb_url: string
  source_url: string
  subject: string
  landmark_slugs: string[]
  catalog: string
}

const record = data as unknown as {
  generated_on: string
  counts: { total: number; by_subject: Record<string, number> }
  photos: ArchivePhoto[]
}

export const archivePhotos = record.photos
/**
 * The credit as it is printed. A Creative Commons license asks for the photographer's name, and the
 * credit line of a Wikimedia photograph has only the place that holds it.
 */
export function creditOf({ creator, credit_line, licence }: ArchivePhoto) {
  const by = creator.replace(/ \(Wikimedia Commons\)$/, '')
  return licence.name.startsWith('CC BY') && !credit_line.includes(by) ? `${by}, via ${credit_line}` : credit_line
}
export const archivePhotoCounts = record.counts
export const archivePhotoSubjects = ['All photographs', ...Object.keys(record.counts.by_subject)]
export const photoByAsset = (id: string) => archivePhotos.find((p) => p.asset_id === id)
export const photosForLandmark = (slug: string) => archivePhotos.filter((p) => p.landmark_slugs.includes(slug))
export const photosForSubject = (subject: string) =>
  subject === 'All photographs' ? archivePhotos : archivePhotos.filter((p) => p.subject === subject)
