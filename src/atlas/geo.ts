export type Point = [lon: number, lat: number]
export interface Feature {
  id: number
  p: Point[]
  kind: string
}
export interface Building {
  id: number
  p: Point[]
  levels: number | null
  height: number | null
}
export interface AtlasData {
  land: Point[][]
  buildings: Building[]
  lines: Feature[]
  areas: Feature[]
}
export const origin: Point = [-82.458, 27.922]
// First-order tangent plane on WGS84. Scene x east, y up and z south, in metres.
export function local([lon, lat]: Point): [number, number] {
  return [(lon - origin[0]) * 98432.57, (origin[1] - lat) * 110818.18]
}
export function centre({ p }: Building): Point {
  return [0, 1].map(
    (i) => (Math.min(...p.map((x) => x[i])) + Math.max(...p.map((x) => x[i]))) / 2,
  ) as Point
}
export function heightOf(b: Building) {
  return b.height && b.height > 0 ? b.height : b.levels ? b.levels * 3.3 : 5
}
