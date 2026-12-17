import { assets, dateText } from './evidence'
export type PhotoId = number
export const collection = assets.map((a) => ({
  ...a,
  year: Number(a.date.slice(0, 4)),
  placeId: ['ast-0037', 'ast-0038', 'ast-0040', 'ast-0041'].includes(a.assetId)
    ? 'P002'
    : undefined,
  storyId:
    a.collection === 'Land sales'
      ? 'S006'
      : a.collection === 'Hotels'
        ? 'S005'
        : a.collection === 'From the air'
          ? 'S001'
          : 'S003',
}))
export function photograph(id: number) {
  const item = collection.find((p) => p.id === id)
  if (!item) throw new Error('Photograph is outside the reviewed selection ' + id)
  return item
}
export const photos: Record<number, [string, string]> = Object.fromEntries(
  collection.map((p) => [p.id, [p.title, dateText(p.date)]]),
)
export const archiveUrl = (id: number) => photograph(id).url
export const atPlace = (id: string) => collection.filter((photo) => photo.placeId === id)
