const chalk = '#faf6e9',
  sand = '#e3cda2',
  stone = '#ded6c7'
type Finish = [
  height: number,
  paint: string,
  side: number,
  start: number,
  end: number,
  setback: number,
]
// Approximate street elevations. The rest of each floor plate follows the mapped ring.
// South-block raw height tags (14–18 m) disagree with the visible single-story shops.
export const fronts: Record<number, Finish> = {
  522963135: [4.6, stone, 1, 9.5, 23, 19],
  522963693: [4.85, '#9096a3', -1, 20.6, 39, 31.2],
  522963518: [4.3, sand, 1, 40, 62, 19.9],
  522963692: [4.4, stone, -1, 39.7, 47.6, 18.65],
  522963691: [4.45, '#eee9dc', -1, 47.6, 55.3, 18.6],
  522963688: [4.4, stone, -1, 55.3, 62.4, 18.5],
  522963519: [4.6, '#efe7d4', 1, 62, 77.2, 19.9],
  522963675: [4.6, sand, 1, 77.3, 91, 17.8],
  522963686: [5.2, '#e8e1d2', -1, 62.5, 92.4, 26.9],
  522963684: [7.65, chalk, -1, 92.5, 100.6, 18.95],
  522963672: [4.75, chalk, 1, 92.9, 160.2, 15.7],
  522963681: [4.45, '#eee8db', -1, 100.7, 115.6, 18.45],
  522963679: [7.15, '#f3f1ee', -1, 115.6, 129.35, 18.25],
  522963677: [8.45, '#f0d6a1', -1, 132, 145.2, 15.8],
  522962338: [5.1, '#eeeadf', -1, 200.6, 220.3, 29.1],
  522962356: [5.2, chalk, 1, 203, 210.6, 20.6],
  522962334: [6.2, '#efd696', -1, 223.6, 255, 20.25],
  522962346: [5.2, stone, 1, 226.8, 243.9, 26.8],
  769482746: [4.2, stone, 1, 263.3, 273.1, 21.7],
  522963080: [5.2, '#e4d9c8', 1, 273.2, 298.6, 24.2],
  522962286: [4.4, '#edf2ee', -1, 306, 326.05, 26.1],
}
export const isFront = (id: number) =>
  Object.hasOwn(fronts, id) || [769478920, 769478921, 769478922].includes(id)
export function facing(id: number) {
  const f = fronts[id]
  if (!f) return
  const [height, , side, a, b, d] = f
  return { station: id === 522963518 ? 44.4 : (a + b) / 2, side, d, height }
}
