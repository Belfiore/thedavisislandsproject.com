// Island-wide figures for /values, read at build time from the compiled insights file
// (scripts/compile-property-values.mjs, research batch 96xx). Server components only: client
// components receive what they need as props.
import raw from '../../public/data/property/insights.json'
import type { Insights } from './property-values'

export const insights = raw as Insights
