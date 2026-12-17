import { length } from './route'
export type Walk = { index: number; station: number }
type Stop = {
  name: string
  key: string
  s: number
  angle: number
  offset?: number
  pitch?: number
  zoom?: number
  id?: number
  source?: string
}
export const stops: Stop[] = [
  { name: 'North crossing', key: 'north', s: 0, angle: 0, pitch: 0 },
  {
    name: 'Bank OZK',
    key: 'bank',
    s: 34,
    angle: -1.71,
    id: 522963693,
    zoom: 1.37,
    source:
      'https://assets.contentstack.io/v3/assets/blt55f97d23af1029bd/bltc4431bc21a70639d/64136e939642cf6c83a20691/Bank_OZK_Hours_of_Operations_-_2.1.23.pdf#page=3',
  },
  {
    name: 'Little Palm Café',
    key: 'little-palm',
    s: 47,
    angle: 1.79,
    offset: 7,
    zoom: 1.29,
    id: 522963518,
    source: 'https://www.littlepalmcafe.com/',
  },
  { name: 'North shopfronts', key: 'north-shops', s: 79, angle: -1.26, offset: -4, id: 522963686 },
  { name: 'Village shops', key: 'shops', s: 102, angle: 1.04, id: 522963672 },
  { name: '232 East Davis', key: 'pharmacy', s: 106, angle: -1.43, offset: -2, id: 522963681 },
  {
    name: 'Bay Isle',
    key: 'bay-isle',
    s: 145,
    angle: -1.88,
    offset: 4,
    pitch: 0.124,
    id: 522963677,
  },
  { name: 'Biscayne Avenue', key: 'biscayne', s: 158, angle: 0, pitch: 0 },
  {
    name: 'South shopfronts',
    key: 'south-shops',
    s: 237,
    angle: -1.49,
    offset: 4,
    pitch: 0.08,
    id: 522962334,
  },
  {
    name: 'KIKI',
    key: 'kiki',
    s: 315,
    angle: -1.36,
    offset: 1,
    id: 522962286,
    source: 'https://www.kikistreats.com/',
  },
  { name: 'South crossing', key: 'south', s: length, angle: Math.PI, pitch: 0 },
]
export function walkAt(index: number): Walk {
  return { index, station: stops[index].s }
}
