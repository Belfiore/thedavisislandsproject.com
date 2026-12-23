// Rights-cleared photographs compiled from every research catalog by
// scripts/compile-photo-archive.mjs. Pictures load from the repository that holds them.
import data from './photo-archive.generated.json'

export type ArchivePhoto = {
  asset_id: string
  title: string
  date: string
  year: number | null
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
export const archivePhotoCounts = record.counts
export const archivePhotoSubjects = ['All photographs', ...Object.keys(record.counts.by_subject)]
export const photoByAsset = (id: string) => archivePhotos.find((p) => p.asset_id === id)
export const photosForLandmark = (slug: string) => archivePhotos.filter((p) => p.landmark_slugs.includes(slug))
export const photosForSubject = (subject: string) =>
  subject === 'All photographs' ? archivePhotos : archivePhotos.filter((p) => p.subject === subject)
