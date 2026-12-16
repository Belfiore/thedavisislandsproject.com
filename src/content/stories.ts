import { airport, bay, pool, type Place } from './records'
import { assets } from './evidence'
export type Story = {
  id: string
  slug: string
  title: string
  topic: string
  photo?: number
  second?: number
  deck: string
  sections: string[]
  place?: Place
  year?: number
}
const print = (assetId: string) => assets.find((a) => a.assetId === assetId)!.id
// Story order and questions are editorial. Narrative statements come from claims.
export const stories: Story[] = [
  {
    id: 'S001',
    slug: 'making-the-islands',
    title: 'How the islands took shape',
    topic: 'Origins',
    photo: print('ast-0030'),
    second: print('ast-0019'),
    year: 1927,
    deck: 'What can a chart tell us about the land beneath our feet? Follow the names through the records, then look at the water inside the outline.',
    sections: ['cfl-0001', 'clm-0107', 'clm-0108', 'clm-0109'],
  },
  {
    id: 'S003',
    slug: 'east-davis-boulevard',
    title: 'The storefronts of East Davis',
    topic: 'The Village',
    photo: print('ast-0037'),
    second: print('ast-0041'),
    place: bay,
    year: 1952,
    deck: 'Look for the towers above the arcade. Which details can help identify the building, and what can a shop sign tell us about its tenants?',
    sections: ['cfl-0012', 'clm-0073', 'clm-0102', 'clm-0101'],
  },
  {
    id: 'S005',
    slug: 'two-hotel-sites',
    title: 'The Mirasol and the Davis Arms',
    topic: 'Hotels',
    photo: print('ast-0043'),
    second: print('ast-0036'),
    deck: 'Follow the photographs from one site to the other. Can a catalog caption and an inscription tell different stories about the same negative?',
    sections: ['cfl-0011', 'clm-0104'],
  },
  {
    id: 'S004',
    slug: 'an-airport-on-the-bay',
    title: 'An airport on the bay',
    topic: 'Aviation',
    place: airport,
    deck: 'What changed along the channel, and which opening date does the evidence support?',
    sections: ['clm-0049', 'cfl-0014'],
  },
  {
    id: 'S002',
    slug: 'upstairs-for-a-swim',
    title: 'Looking for the pool records',
    topic: 'Open questions',
    place: pool,
    deck: 'Do you have a dated photograph or a program from a swimming meet? Help us verify the story of this place.',
    sections: [],
  },
]
