import { type Layer, sourceById } from '@/content/storms'

const layerText: Record<Layer, string> = {
  measured: 'Measured',
  recorded: 'Recorded',
  modeled: 'Modeled',
  estimate: 'Best-track estimate',
}
/** Whether a layer was measured, recorded, modeled or estimated, shown beside it (ANIMATION_SPEC). */
export function LayerTag({ layer }: { layer: Layer }) {
  return <span className={'layerTag ' + layer}>{layerText[layer]}</span>
}

/** Short source names for captions; the full entries are in the sources section. */
const short: Record<string, string> = {
  'src-1201': 'NHC Helene report',
  'src-1202': 'NHC Milton report',
  'src-1203': 'NHC Debby report',
  'src-1204': 'NHC Idalia report',
  'src-1205': 'NHC Ian report',
  'src-1206': 'NHC HURDAT2',
  'src-1207': 'NOAA CO-OPS water levels',
  'src-1208': 'NOAA CO-OPS datums',
  'src-1212': 'USGS 3DEP lidar',
  'src-1213': 'HCPA permit history',
  'src-1214': 'City of Tampa permits',
  'src-1215': 'FEMA NFIP claims',
  'src-1216': 'FEMA NFIP policies',
  'src-1217': 'Census tracts',
  'src-1218': 'Florida PSC outage reports',
  'src-1219': 'City of Tampa vulnerability assessment',
  'src-1221': 'Bay News 9 on damage letters',
  'src-1225': 'Aviation Authority on the airfield',
  'src-1227': 'AIN on the airfield',
  'src-1229': 'FEMA on the hospital barrier',
  'src-1230': 'Florida Politics on the hospital barrier',
  'src-1246': 'City of Tampa on damage letters',
}
export const shortSource = (id: string) => short[id] ?? sourceById(id)?.title ?? id

/** "Sources · NOAA CO-OPS water levels · NHC HURDAT2", each linking to its entry below. */
export function Cite({ ids, children }: { ids: string[]; children?: React.ReactNode }) {
  return (
    <p className="cite">
      {children}
      <span>Sources</span>
      {ids.map((id) => (
        <a key={id} href={'#' + id}>
          {shortSource(id)}
        </a>
      ))}
    </p>
  )
}
