// Which of the 24 landmarks a click on a mapped feature opens.
import { catalogOfWaterfront } from '@/content/landmark-catalog'
import { framing, landmarkOfWay } from '@/content/landmarks'

/**
 * The landmark a mapped feature opens. A court or clubhouse that research lists as a landmark of
 * its own opens that one; any other wing, pier, runway or building of a waterfront landmark opens
 * the waterfront landmark, as it did before the catalog.
 */
const framingLandmark: Record<string, string> = {
  tennis: 'sandra-freedman-tennis-complex',
  'garden-club': 'davis-islands-garden-club',
}
const ofFraming = new Map<number, string>(
  framing.flatMap((f) =>
    framingLandmark[f.id] ? [...(f.scene.areas ?? []), ...(f.scene.buildings ?? []).map((b) => b.way)].map((w) => [w, framingLandmark[f.id]] as const) : [],
  ),
)
export function slugOfWay(way: number) {
  const own = ofFraming.get(way)
  if (own) return own
  const w = landmarkOfWay(way)
  return w ? catalogOfWaterfront(w.id).slug : undefined
}

