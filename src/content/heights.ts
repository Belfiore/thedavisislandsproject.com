import type { SceneBuilding } from './scene'

/** How the building panel speaks of a height: what it is called, how sure it is, and where it comes from. */
export function heightWords({ height, storeys }: Pick<SceneBuilding, 'height' | 'storeys'>): { title: string; state: 'measured' | 'estimated' | 'assumed'; note: string } {
  const estimated = (note: string) => ({ title: 'Estimated height', state: 'estimated' as const, note: `${note} Not measured.` })
  switch (height.method) {
    case 'lidar-median':
      return { title: 'Roof height', state: 'measured', note: 'Median roof return in the 2025 lidar survey, above the ground beside the building.' }
    case 'lidar-planes':
      return height.confidence === 'estimated'
        ? estimated('Middle of the roof as it was drawn by hand: the 2025 lidar survey shows this building only in part.')
        : { title: 'Roof height', state: 'measured', note: 'Middle of the roof, on planes drawn by hand from the 2025 lidar survey, above the ground beside the building.' }
    case 'lidar-lowest':
      return estimated('Lowest returns over this shed in the 2025 lidar survey, for the higher ones are leaves.')
    case 'storeys-estimate':
      return estimated(`${storeys} ${storeys === 1 ? 'storey' : 'storeys'} at 3.2 m, from the County roll.`)
    case 'floors on record':
      return estimated('From the floors on record.')
    case 'assumed':
      return { title: 'Assumed height', state: 'assumed', note: 'One storey assumed. No height is on record for this building yet.' }
  }
}
