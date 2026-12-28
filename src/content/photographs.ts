import { assets, dateText } from './evidence'
export type PhotoId = number
const relatedStory: Record<string, string> = {
  'D. P. Davis': 'S008',
  'Land sales': 'S006',
  Hotels: 'S005',
  'From the air': 'S001',
  'The Village': 'S003',
}
export const collection = assets.map((a) => ({
  ...a,
  year: Number(a.date.slice(0, 4)),
  placeId: ['ast-0037', 'ast-0038', 'ast-0040', 'ast-0041'].includes(a.assetId)
    ? 'P002'
    : undefined,
  storyId: relatedStory[a.collection],
}))
export function photograph(id: number) {
  const item = collection.find((p) => p.id === id)
  if (!item) throw new Error('Photograph is outside the reviewed selection ' + id)
  return item
}
export const photos: Record<number, [string, string]> = Object.fromEntries(
  collection.map((p) => [p.id, [p.title, dateText(p.date)]]),
)
/** The library's date for this print does not match its own title, so the date is given as the library's. */
export const dateInDoubt = (assetId: string) => assetId === 'ast-0036'
/** A photograph's date as pages outside the stories print it. */
export const photoDate = (id: PhotoId) =>
  (dateInDoubt(photograph(id).assetId) ? 'Library date: ' : '') + photos[id][1]
export const archiveUrl = (id: number) => photograph(id).url
export const atPlace = (id: string) => collection.filter((photo) => photo.placeId === id)
