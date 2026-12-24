// Publication boundary for the sports grounds (data/scene/fields-2026.json). Present day only.
import { readFileSync, writeFileSync } from 'node:fs'

const raw = JSON.parse(readFileSync('data/scene/fields-2026.json', 'utf8'))
const keep = ({ source, date, confidence, note, order, ...row }) => row
const out = {
  courts: raw.courts.map(keep),
  diamonds: raw.diamonds.map(keep),
  basketball: raw.basketball.map(keep),
  playgrounds: raw.playgrounds.map(keep),
  furniture: raw.furniture.map(keep),
}
writeFileSync('src/content/fields.generated.json', JSON.stringify(out) + '\n')
console.log(`Fields · ${out.courts.length} tennis courts · ${out.diamonds.length} diamonds · ${out.furniture.length} pieces of furniture`)
