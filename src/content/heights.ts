import type { SceneBuilding } from './scene'

/** How the building panel speaks of a height: what it is called, how sure it is, and where it comes from. */
export function heightWords({ height, storeys }: Pick<SceneBuilding, 'height' | 'storeys'>): { title: string; state: 'measured' | 'estimated' | 'assumed'; note: string } {
  const estimated = (note: string) => ({ title: 'Estimated height', state: 'estimated' as const, note })
  switch (height.method) {
    case 'lidar-median':
      return { title: 'Roof height', state: 'measured', note: 'The middle height of the roof above the ground beside it, from a 2025 laser survey.' }
    case 'lidar-planes':
      return height.confidence === 'estimated'
        ? estimated('The 2025 laser survey shows only part of this building, so its roof was drawn by hand.')
        : { title: 'Roof height', state: 'measured', note: 'The middle height of the roof above the ground beside it, drawn by hand from a 2025 laser survey.' }
    case 'lidar-lowest':
      return estimated('Leaves hide most of this shed in the 2025 laser survey, so this uses the lowest points it measured.')
    case 'storeys-estimate':
      return estimated(`County records give ${storeys} ${storeys === 1 ? 'story' : 'stories'}, drawn at 3.2 m each.`)
    case 'floors on record':
      return estimated('Worked out from the number of floors on record.')
    case 'assumed':
      return { title: 'Assumed height', state: 'assumed', note: 'Drawn as one story.' }
  }
}
