// Every stop, in the order of `slugs`. One file a stop.
import type { TourStop } from '../types'
import { administrationBuilding } from './administration-building'
import { aegeanAvenue } from './aegean-avenue'
import { airport } from './airport'
import { bridges } from './bridges'
import { coliseum } from './coliseum'
import { countryClub } from './country-club'
import { marjoriePark } from './marjorie-park'
import { merryMakers } from './merry-makers'
import { mirasol } from './mirasol'
import { palaceOfFlorence } from './palace-of-florence'
import { palmerin } from './palmerin'
import { royJenkinsPool } from './roy-jenkins-pool'
import { seaplaneBasin } from './seaplane-basin'
import { tampaGeneral } from './tampa-general'
import { villaDeLeon } from './villa-de-leon'
import { village } from './village'
import { westDavis } from './west-davis'
import { yachtClub } from './yacht-club'

export const stops: readonly TourStop[] = [
  marjoriePark,
  tampaGeneral,
  bridges,
  villaDeLeon,
  administrationBuilding,
  aegeanAvenue,
  palaceOfFlorence,
  mirasol,
  westDavis,
  merryMakers,
  coliseum,
  countryClub,
  yachtClub,
  seaplaneBasin,
  airport,
  village,
  palmerin,
  royJenkinsPool,
]
