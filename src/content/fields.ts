import data from './fields.generated.json'

export type LonLat = [number, number]
export type FieldCourt = {
  id: string
  kind: 'tennis'
  ring: LonLat[]
  runoff: LonLat[]
  net: LonLat[]
  clay: string
  surround: string
}
export type Diamond = {
  id: string
  kind: 'baseball' | 'softball'
  ring: LonLat[]
  clay: LonLat[]
  home: LonLat
  first: LonLat
  second: LonLat
  third: LonLat
  mound: LonLat
  foul: LonLat[]
  dirt: string
  grass: string
}
export type Hoops = { id: string; kind: 'basketball'; ring: LonLat[]; hoopA: LonLat; hoopB: LonLat; surface: string }
export type Playground = { id: string; kind: 'playground'; ring: LonLat[] }
export type Furniture = {
  id: string
  kind: 'light' | 'bench' | 'practice-wall' | 'dugout' | 'bleachers' | 'scoreboard'
  at?: LonLat
  line?: LonLat[]
  height?: number
  lamps?: number
  turn?: number
}
export type Fields = {
  courts: FieldCourt[]
  diamonds: Diamond[]
  basketball: Hoops[]
  playgrounds: Playground[]
  furniture: Furniture[]
}

/** Sports grounds drawn today only. */
export const fields: Fields = data as unknown as Fields
