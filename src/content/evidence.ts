import catalog from './catalog.generated.json'

export const { claims, conflicts, sources, assets, buildings, units, occupancies, addressCaption } =
  catalog
export type Claim = (typeof claims)[number]
export function required<T extends { id: string }>(rows: T[], id: string): T {
  const entry = rows.find((row) => row.id === id)
  if (!entry) throw new Error('Missing catalog record ' + id)
  return entry
}
export const claim = (id: string) => required(claims, id)
export const source = (id: string) => required(sources, id)
export const building = (id: string) => required(buildings, id)
export const disputes = {
  'cfl-8271': { heading: 'Second payments or profits?', include: [] },
  'cfl-8241': { heading: 'When did the bowling lanes go in?', include: [] },
  'cfl-8211': { heading: 'October 12 or October 13?', include: [] },
  'cfl-8212': { heading: 'Who was there, and what did they see?', include: [] },
  'cfl-8213': { heading: 'What did the steward at the door hear?', include: [] },
  'cfl-8214': { heading: 'Did Davis carry a large sum of cash?', include: [] },
  'cfl-8215': { heading: 'Was the voyage meant for a divorce?', include: [] },
  'cfl-8216': { heading: 'Was Lucille Zehring a Mack Sennett bathing beauty?', include: [] },
  // clm-8222 (the captain's suspicion and the rumors) is shown with this dispute. Research plans to
  // add it to the register group; until then it is included here, and never cited on its own.
  'cfl-9903': { heading: 'How, and on which day, was D. P. Davis lost?', include: ['clm-8222'] },
  'cfl-2207': { heading: 'Whose names appear in the sales accounts?', include: [] },
  'cfl-2201': { heading: 'How many lots sold on the first day?', include: [] },
  'cfl-0001': { heading: 'What were the islands called?', include: ['clm-0010', 'clm-0011'] },
  'cfl-0011': { heading: 'The Mirasol and the Davis Arms', include: [] },
  'cfl-0012': { heading: 'Who designed Bay Isle?', include: ['clm-0072'] },
  'cfl-0014': { heading: 'When did the airport open?', include: [] },
  'cfl-0021': { heading: 'Which July date?', include: [] },
  'cfl-1101': { heading: 'How badly were the F-4C pilots hurt?', include: [] },
  'cfl-1201': { heading: 'How deep was the Helene water on Davis Islands?', include: [] },
  'cfl-1204': { heading: 'Homes destroyed, or homes demolished after the storm?', include: [] },
  'cfl-1311': { heading: 'When did the country club building come down?', include: [] },
}
export type Dispute = keyof typeof disputes
export function group(id: string) {
  if (id.startsWith('clm-')) {
    const row = claim(id)
    if (row.conflict_refs.length) throw new Error('Use the complete dispute for ' + id)
    return [row]
  }
  const issue = required(conflicts, id)
  const include = disputes[id as Dispute].include
  const lead: Record<string, string[]> = {
    'cfl-0001': ['clm-0003', 'clm-0008'],
    'cfl-0011': ['clm-0106', 'clm-0098', 'clm-0099'],
    'cfl-0012': ['clm-0100'],
  }
  return [...new Set([...(lead[id] ?? []), ...issue.members, ...include])].map(claim)
}
export const dateText = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(date))
    : date
export const observationsIn = (year?: number) =>
  occupancies.flatMap((o) => {
    const observations = o.observations.filter(
      (obs) => !year || obs.date?.slice(0, 4) === String(year),
    )
    return observations.length ? [{ ...o, observations }] : []
  })

export const observationYears = [
  ...new Set(
    occupancies.flatMap((o) =>
      o.observations.flatMap((obs) => (obs.date ? [Number(obs.date.slice(0, 4))] : [])),
    ),
  ),
].sort()
