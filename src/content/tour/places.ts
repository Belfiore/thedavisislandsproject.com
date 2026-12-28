// Where to stand at each stop, what to face, and what is outlined on its map. Longitude, latitude.
//
// Each standing spot was set in December 2026 against the sidewalks measured by the lidar of January
// 2025, the City's building footprints and the federal aerial photograph. Nobody has stood on them
// for this page yet: docs/tour-shot-list.md lists what a person still has to check on the ground.
import type { Place, StopSlug } from './types'

export const places: Record<StopSlug, Place> = {
  'marjorie-park': {
    // The end of the lawn, by the water, past the tall palm. The shrubs on the seawall are lowest here.
    stand: [-82.455868, 27.934775],
    face: [-82.45586, 27.9379],
    on: 'the park lawn',
  },
  'tampa-general': {
    // The small garden across from the pavilion on the waterfront, at the crosswalk.
    stand: [-82.45978, 27.937235],
    face: [-82.45985, 27.93765],
    buildings: ['city-392785'],
  },
  bridges: {
    // The walk along the seawall, between the outbound span on the right and the inbound one on the left.
    stand: [-82.460393, 27.937135],
    face: [-82.4612, 27.9374],
    ground: ['bridges'],
  },
  'villa-de-leon': {
    stand: [-82.4591218, 27.935615],
    face: [-82.4595, 27.93556],
    buildings: ['osm-522963576'],
  },
  'administration-building': {
    // A little up from the front door, where the oak across the street does not hide the round tower.
    stand: [-82.45851, 27.935034],
    face: [-82.45878, 27.93486],
    buildings: ['city-772077'],
  },
  'aegean-avenue': {
    stand: [-82.459024, 27.93444],
    face: [-82.45932, 27.93441],
    buildings: ['city-772073'],
    lost: [{ label: '32 Aegean, gone since 2024', outline: 'way/522962880' }],
  },
  'palace-of-florence': {
    stand: [-82.45802, 27.93418],
    face: [-82.45775, 27.93436],
    buildings: ['city-772075'],
  },
  mirasol: {
    // Straight across from the tower, just above the corner of Bering Street.
    stand: [-82.456513, 27.93161],
    face: [-82.4569, 27.93158],
    buildings: ['city-169177'],
  },
  'west-davis': {
    stand: [-82.4571337, 27.9285563],
    face: [-82.45762, 27.92862],
    lost: [{ label: 'Davis’s villa, gone since 2025', outline: 'way/522963183' }],
    ground: ['parcel/1951440000'],
    gone: ['city-233220'],
  },
  'merry-makers': {
    // Across Danube Avenue from the front doors, on the way to the Coliseum.
    stand: [-82.45572, 27.9282],
    face: [-82.455836, 27.928034],
    buildings: ['city-317493'],
  },
  coliseum: {
    stand: [-82.453157, 27.924507],
    face: [-82.45365, 27.92385],
    ground: [[[-82.45438, 27.92395], [-82.4533, 27.92438], [-82.45305, 27.92385], [-82.45285, 27.92315], [-82.4536, 27.92325], [-82.45425, 27.92365]]],
  },
  'country-club': {
    // The corner of Itasca and Luzon avenues. The clubhouse stood across Itasca, placed from an aerial of June 1927.
    stand: [-82.45531, 27.921835],
    face: [-82.4558, 27.9219],
    label: 'Where the clubhouse stood',
    ground: ['parcel/1960380000', 'parcel/1960385550'],
  },
  'yacht-club': {
    // Where the public road ends. The road on to the club is private.
    on: 'the sand on the basin side of the road, where there is no sidewalk',
    stand: [-82.44793, 27.90822],
    face: [-82.4502, 27.9084],
    reach: 320,
    buildings: ['city-272510'],
  },
  'seaplane-basin': {
    on: 'the shoulder on the water side, where there is no sidewalk',
    stand: [-82.447511, 27.91127],
    face: [-82.4488, 27.9102],
    // The whole bowl, with the arm of land that closes it.
    reach: 500,
  },
  airport: {
    stand: [-82.450615, 27.91245],
    face: [-82.4497, 27.9144],
    reach: 200,
  },
  village: {
    label: 'Bay Isle Building',
    stand: [-82.453099, 27.926301],
    face: [-82.45345, 27.92626],
    buildings: ['bld-0005'],
  },
  palmerin: {
    stand: [-82.45594, 27.92947],
    face: [-82.45573, 27.92966],
    buildings: ['city-772047'],
  },
  'roy-jenkins-pool': {
    stand: [-82.454627, 27.92974],
    face: [-82.45462, 27.92939],
    ground: ['parcel/1950330000'],
  },
}
