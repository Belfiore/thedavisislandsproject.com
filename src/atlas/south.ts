// Today's south end: yacht club yard, dog beach, boat ramp lot, breakwater and dry storage.
// Present day only. Positions from the County aerial of 2023 and the owner's brief of December
// 2026 (data/scene/south-2026.json). Fences already stand from barriers-2026.json.
import * as T from 'three'
import { Kit, lawn, type XY } from './kit'
import { standCar } from './cars'

export function southEnd() {
  const k = new Kit()
  const sand = '#f3efe4',
    wet = '#e4dcc8',
    mangrove = '#2f4a32',
    asphalt = '#6f716c',
    stall = '#f2efe6',
    concrete = '#d4cfc2',
    rock = '#cfc6b4',
    wood = '#8a7358',
    shade = '#d9c7a0',
    steel = '#8d9490'

  // Dog beach: nearly white sand on the real waterline, mangroves behind it.
  // The east beach by the airport, and the basin beach west of the ramp.
  k.slab(
    [
      [1136, 1062],
      [1158, 1068],
      [1162, 1120],
      [1154, 1188],
      [1142, 1192],
      [1134, 1140],
      [1132, 1090],
    ],
    lawn + 0.1,
    sand,
  )
  k.slab(
    [
      [1048, 1312],
      [1076, 1318],
      [1086, 1360],
      [1078, 1420],
      [1064, 1488],
      [1048, 1528],
      [1036, 1532],
      [1042, 1480],
      [1054, 1410],
      [1058, 1354],
      [1046, 1320],
    ],
    lawn + 0.08,
    sand,
  )
  k.slab(
    [
      [1036, 1532],
      [1048, 1528],
      [1052, 1540],
      [1038, 1544],
    ],
    lawn + 0.02,
    wet,
  )
  for (let z = 1214, i = 0; z < 1348; z += 7, i++) {
    const x = 1042 + 18 * Math.sin(i * 0.7) + (i % 3)
    k.post(x, z, lawn, lawn + 2.4 + (i % 3) * 0.4, 1.6 + (i % 2) * 0.4, mangrove, 5)
    k.post(x + 3.2, z + 2.1, lawn, lawn + 2.1, 1.3, '#3a5a38', 5)
  }
  for (let z = 1070, i = 0; z < 1188; z += 6, i++) {
    k.post(1130 + (i % 3), z, lawn, lawn + 2.6, 1.8, mangrove, 5)
    k.post(1126, z + 2, lawn, lawn + 2.2, 1.4, '#3a5a38', 5)
  }

  // Wash station, shade, parking at the dog beach.
  k.box(1118, 1368, lawn, lawn + 1.15, 1.4, 0.7, steel)
  k.box(1118, 1368, lawn + 1.15, lawn + 1.28, 1.5, 0.8, '#dfe3e0')
  for (const [x, z] of [
    [1108, 1388],
    [1124, 1410],
  ] as XY[]) {
    k.post(x, z, lawn, lawn + 2.6, 0.08, wood)
    k.box(x, z, lawn + 2.5, lawn + 2.62, 3.4, 3.4, shade)
  }
  k.slab(
    [
      [1096, 1360],
      [1128, 1360],
      [1128, 1424],
      [1096, 1424],
    ],
    lawn + 0.07,
    asphalt,
  )
  for (let z = 1364; z < 1420; z += 2.7) k.box(1112, z, lawn + 0.08, lawn + 0.09, 4.6, 0.08, stall)

  // Boat-ramp trailer lot: one paved sheet with long marked stalls.
  k.slab(
    [
      [1118, 1224],
      [1172, 1224],
      [1176, 1320],
      [1120, 1322],
    ],
    lawn + 0.075,
    asphalt,
  )
  const stalls: { x: number; z: number; turn: number }[] = []
  for (const x of [1134, 1156])
    for (let z = 1236, i = 0; z < 1312; z += 6.4, i++) {
      k.box(x, z, lawn + 0.08, lawn + 0.09, 0.1, 5.6, stall)
      stalls.push({ x, z, turn: x < 1145 ? 1.15 : -1.15 })
    }

  // Wash-down pad by the ramp.
  k.slab(
    [
      [1160, 1230],
      [1176, 1230],
      [1176, 1246],
      [1160, 1246],
    ],
    lawn + 0.09,
    concrete,
  )
  k.box(1168, 1238, lawn, lawn + 1.2, 0.5, 0.5, steel)

  // Floating docks with hinged gangways and pilings, east of the mapped courtesy piers.
  const docks: { root: XY; end: XY }[] = [
    { root: [1194, 1224], end: [1208, 1220] },
    { root: [1196, 1248], end: [1226, 1255] },
  ]
  for (const { root, end } of docks) {
    k.ribbon([root, end], 1.15, 0.42, '#c4b49a')
    const mx = (root[0] + end[0]) / 2,
      mz = (root[1] + end[1]) / 2
    k.ribbon([root, [mx, mz]], 0.7, 0.55, '#b7a283')
    for (const t of [0.25, 0.55, 0.85]) {
      const x = root[0] + (end[0] - root[0]) * t,
        z = root[1] + (end[1] - root[1]) * t
      k.post(x, z, -1.6, 1.15, 0.14, '#6a5a48')
    }
  }

  // Breakwater off the ramp: a pale rock line, the landmark missing from pull request 91.
  const wall: XY[] = [
    [1228, 1200],
    [1260, 1259],
    [1259, 1280],
  ]
  k.ribbon(wall, 3.2, 0.55, rock)
  k.ribbon(wall, 2.2, 1.05, '#ddd4c4')
  for (let i = 0; i < 18; i++) {
    const t = i / 17
    const x = 1228 + (1260 - 1228) * Math.min(1, t * 1.15),
      z = 1200 + (1280 - 1200) * t
    k.post(x, z, 0.1, 0.7 + (i % 3) * 0.12, 0.55, i % 2 ? rock : '#b9b09e', 5)
  }

  // Yacht club dry storage in two tidy rows, and sailboats along the south shore road.
  const yard: { x: number; z: number }[] = []
  for (const x of [746, 766]) for (let z = 1562; z <= 1590; z += 4.6) yard.push({ x, z })
  for (let x = 724; x <= 800; x += 3.3) yard.push({ x, z: 1612 })
  for (let x = 804; x <= 930; x += 3.4) yard.push({ x, z: 1614 })

  const group = new T.Group()
  group.name = 'South end'
  group.add(k.mesh('south end'))

  // Parked pickups hitched to trailers in the lot: drawn as static cars on the paving.
  const cars = new Kit()
  const put = (a: [number, number, number], b: [number, number, number], c: [number, number, number], hex: string) => cars.tri(a, b, c, hex)
  stalls.forEach((s, i) => {
    if (i % 3 === 2) return
    standCar(put, s.x + Math.cos(s.turn) * 4.2, s.z + Math.sin(s.turn) * 4.2, lawn + 0.08, s.turn, 2, i % 2 ? '#d8d6d0' : '#3d4a58')
  })
  group.add(cars.mesh('ramp pickups'))
  group.userData.stalls = stalls
  group.userData.yard = yard
  return { group, stalls, yard }
}
