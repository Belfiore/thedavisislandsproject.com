// What is fitted to the walls of the larger ordinary buildings: apartments, condominiums, offices and hotels.
// Returns nothing where the building is not one of them, and house.ts fits it out then.
import type { SceneBuilding } from '../../content/scene'
import type { Fitting, Stretch } from './house'
import type { Tools } from './parts'

export function furnishBlock(_t: Tools, _b: SceneBuilding, _stretches: Stretch[], _f: Fitting): { windows: number; doors: number; garages: number; balconies: number } | undefined {
  return undefined
}
