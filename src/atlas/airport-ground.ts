// Today's Peter O. Knight Airport ground: pale runways, aprons, tie-downs, fuel, windsock,
// helipad paint, parked aircraft and a beacon mast. Present day only. Positions from the County
// aerial of 2023 (data/scene/south-2026.json). Runway lights after dark stay with map life.
import * as T from 'three'
import { Kit, lawn, type XY } from './kit'

export function airportGround() {
  const k = new Kit()
  const pave = '#c9c2b2',
    asphalt = '#8a8680',
    concrete = '#d5d0c4',
    yellow = '#e2bd45',
    white = '#f3f1e8',
    tank = '#eceae4',
    sock = '#e07a2f',
    mast = '#d8d4c8'

  // Aprons the audit found missing: terminal concrete, hangar apron, tie-down pad.
  k.slab(
    [
      [718, 965],
      [800, 965],
      [800, 1037],
      [718, 1037],
    ],
    lawn + 0.12,
    concrete,
  )
  k.slab(
    [
      [800, 1000],
      [980, 1000],
      [980, 1060],
      [800, 1060],
    ],
    lawn + 0.12,
    concrete,
  )
  k.slab(
    [
      [937, 1017],
      [993, 1017],
      [993, 1040],
      [937, 1040],
    ],
    lawn + 0.13,
    pave,
  )
  // Tie-down marks.
  for (let x = 944; x < 990; x += 7.5)
    for (const z of [1022, 1034]) {
      k.box(x, z, lawn + 0.14, lawn + 0.15, 0.35, 0.35, white)
      k.ribbon(
        [
          [x - 2.2, z],
          [x + 2.2, z],
        ],
        0.06,
        lawn + 0.145,
        yellow,
      )
    }

  // Fuel pad, tanks, bollards.
  k.slab(
    [
      [659, 1014],
      [700, 1014],
      [700, 1026],
      [659, 1026],
    ],
    lawn + 0.12,
    concrete,
  )
  for (const x of [676, 684, 692]) {
    k.box(x, 1020, lawn + 0.4, lawn + 1.5, 3.4, 1.3, tank)
    k.post(x, 1020, lawn + 1.5, lawn + 1.7, 0.18, '#c5c2b8')
  }
  for (const x of [662, 668, 696]) k.post(x, 1016, lawn, lawn + 0.85, 0.12, '#d8c24a')

  // Helipad paint: two squares in yellow circles.
  for (const [x, z] of [
    [647, 1005],
    [674, 1001],
  ] as XY[]) {
    k.box(x, z, lawn + 0.13, lawn + 0.14, 6.2, 6.2, white)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      k.post(x + Math.cos(a) * 7, z + Math.sin(a) * 7, lawn + 0.13, lawn + 0.145, 0.18, yellow, 4)
    }
  }

  // Windsock and its dashed circle.
  k.post(611, 828, lawn, lawn + 6.2, 0.08, mast)
  k.box(613.4, 828, lawn + 5.5, lawn + 6.05, 3.2, 0.55, sock)
  for (let i = 0; i < 20; i++) {
    if (i % 2) continue
    const a = (i / 20) * Math.PI * 2
    k.post(611 + Math.cos(a) * 18, 828 + Math.sin(a) * 18, lawn + 0.06, lawn + 0.08, 0.35, white, 4)
  }

  // Beacon mast by the terminal apron.
  k.post(742, 990, lawn, lawn + 12, 0.12, mast)
  k.box(742, 990, lawn + 12, lawn + 12.6, 0.7, 0.7, '#f4f1e4')

  // Parked aircraft on the apron and tie-downs: simple high-wing shapes, dressing only.
  const planes: XY[] = [
    [760, 980],
    [778, 992],
    [812, 1018],
    [836, 1026],
    [860, 1034],
    [948, 1024],
    [964, 1024],
    [980, 1024],
    [948, 1034],
    [964, 1034],
  ]
  planes.forEach(([x, z], i) => plane(k, x, z, i % 2 ? 0.4 : -0.3, i % 3 ? '#f4f2ec' : '#e8e4d8'))

  // Taxiway dashes the audit found missing, and hold lines.
  k.ribbon(
    [
      [1234, 640],
      [1236, 900],
    ],
    0.12,
    lawn + 0.22,
    yellow,
  )
  k.ribbon(
    [
      [1088, 800],
      [1110, 1000],
    ],
    0.12,
    lawn + 0.22,
    yellow,
  )

  const group = new T.Group()
  group.name = 'Airport ground'
  group.add(k.mesh('airport ground'))
  return { group, planes: planes.length }
}

function plane(k: Kit, x: number, z: number, turn: number, hex: string) {
  k.box(x, z, lawn + 0.55, lawn + 1.85, 7.4, 1.25, hex, turn)
  k.box(x + Math.cos(turn) * 2.4, z + Math.sin(turn) * 2.4, lawn + 1.15, lawn + 1.7, 2.2, 1.05, hex, turn)
  k.box(x, z, lawn + 1.7, lawn + 1.88, 1.5, 10.8, hex, turn)
  k.box(x - Math.cos(turn) * 3.5, z - Math.sin(turn) * 3.5, lawn + 1.55, lawn + 2.7, 0.22, 1.8, hex, turn)
}
