// The buildings with a model of their own, by the id of their outline. A model stands in place of the building's measured
// mass wherever the map is near enough to show one (surround.ts). One that covers several outlines draws under the id of
// one of them, and gives the others a model that draws nothing.
import type { SceneBuilding } from '../../content/scene'
import type { Model } from './parts'
import { drawVillaDeLeon, villaDeLeon, type Tint } from './villa-de-leon'
import { models as mirasol } from './mirasol'
import { models as apartmentHouses } from './apartment-houses'
import { models as civic } from './civic'
import { models as waterside } from './waterside'
import { models as hospital } from './hospital'
import { models as townhomes } from './townhomes'
import { models as shops } from './shop-fronts-south'
import { models as photographedHouses } from './photographed-houses'
import { models as photographedHousesSouth } from './photographed-houses-south'
import { drawTerminal, terminalId, terminalWalk, terminalWing } from './terminal'
import { models as hangars } from './hangars'

/** Draws a building into a model under a picking id, in the tones the record or a default gives it. */
export type Draw = (model: Model, id: number, tint: Tint, b: SceneBuilding) => void
export type Models = Record<string, Draw>
export const drawn: Models = { [villaDeLeon]: drawVillaDeLeon, ...mirasol, ...apartmentHouses, ...civic, ...waterside, ...hospital, ...townhomes, ...shops, ...photographedHouses, ...photographedHousesSouth, ...hangars, [terminalId]: drawTerminal, [terminalWing]: () => {}, [terminalWalk]: () => {} }
