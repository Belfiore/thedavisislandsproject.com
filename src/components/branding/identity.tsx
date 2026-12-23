// The project's own identity on /about/branding: the logos, their light and dark versions, the
// colours, the type, the device icons, the downloads and how to use them. Every picture is the supplied file itself,
// shown at its own proportions; nothing is redrawn.
import { Download } from 'lucide-react'
import {
  brandHref,
  colours,
  configurations,
  contrast,
  deviceIcons,
  interfaceColours,
  socialImages,
  typefaces,
  type Asset,
} from '@/content/brand-identity'

const kb = (size: [number, number]) => `${size[0]} × ${size[1]}`

/** A download link with its format and size: the reader knows what they get before they click. */
function Get({ file, label, size }: { file: string; label: string; size?: [number, number] }) {
  const ext = file.split('.').pop()!.toUpperCase()
  return (
    <a className="idGet" href={brandHref(file)} download data-download={file}>
      <Download size={14} aria-hidden="true" />
      {label} <span>{ext}{size ? ` · ${kb(size)}` : ''}</span>
    </a>
  )
}

function Art({ asset, height }: { asset: Asset; height: number }) {
  return (
    <img
      src={brandHref(asset.file)}
      alt={asset.name}
      width={Math.round((asset.size[0] / asset.size[1]) * height)}
      height={height}
      style={{ maxHeight: height }}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
    />
  )
}

/** The page's opening: the primary logo on its two grounds. */
export function IdentityHero() {
  const primary = configurations[0]
  return (
    <div className="idHeroBoards" role="group" aria-label="The primary logo, light and dark">
      <div className="idBoard light">
        <img src={brandHref(primary.light.file)} alt="The Davis Islands Project logo" width={892} height={325} referrerPolicy="no-referrer" />
      </div>
      <div className="idBoard dark">
        <img src={brandHref(primary.dark.file)} alt="The Davis Islands Project logo in ivory, on forest green" width={892} height={325} referrerPolicy="no-referrer" />
      </div>
    </div>
  )
}

export function Configurations() {
  return (
    <ul className="idConfigs">
      {configurations.map((c) => (
        <li key={c.key} className={'idConfig cfg-' + c.key} data-config={c.key}>
          <div className="idPair">
            <div className="idBoard light">
              <Art asset={c.light} height={c.height} />
            </div>
            <div className="idBoard dark">
              <Art asset={c.dark} height={c.height} />
            </div>
          </div>
          <div className="idConfigText">
            <h3>{c.name}</h3>
            <p>{c.use}</p>
            <p className="idGets">
              <Get file={c.light.file} label="Light" />
              {c.light.png && <Get file={c.light.png} label="Light" size={c.light.pngSize} />}
              <Get file={c.dark.file} label="Dark" />
              {c.dark.png && <Get file={c.dark.png} label="Dark" size={c.dark.pngSize} />}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Palette() {
  return (
    <>
      <ul className="idSwatches">
        {colours.map((c) => (
          <li key={c.hex} className={'idSwatch ' + (c.hex === '#114933' ? 'green' : 'ivory')}>
            <span className="idChip" style={{ background: c.hex }} aria-hidden="true" />
            <span className="idSwatchText">
              <b>{c.name}</b>
              <code>{c.hex}</code>
              <small>RGB {c.rgb}</small>
              <span>{c.use}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="idNote">
        Forest green on warm ivory has a contrast ratio of {contrast} to 1, above the 7 to 1 that WCAG asks of body text
        (AAA). The logo uses these two colours and no others.
      </p>
      <ul className="idAccents" aria-label="Interface colours">
        {interfaceColours.map((c) => (
          <li key={c.hex}>
            <span className="idDot" style={{ background: c.hex }} aria-hidden="true" />
            <b>{c.name}</b> <code>{c.hex}</code> <span>{c.use}. Interface only, never in the logo.</span>
          </li>
        ))}
      </ul>
    </>
  )
}

/**
 * The website's two typefaces, each set in itself. Both are the variable fonts the site ships from
 * @fontsource-variable; the axes and licences are read from those packages' metadata.
 */
export function Typography() {
  return (
    <>
      <ul className="idTypes">
        {typefaces.map((t) => (
          <li key={t.name} className={'idType ' + t.key}>
            <p className="idSpecimen" aria-hidden="true">
              {t.specimen}
            </p>
            <div className="idTypeText">
              <h3>{t.name}</h3>
              <p>{t.use}</p>
              <p className="idTypeFacts">{t.facts}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="idNote">
        Both are open-source typefaces under the{' '}
        <a className="textlink" href="https://openfontlicense.org">
          SIL Open Font License 1.1
        </a>
        , served from this website rather than from a font service. They are modern typefaces with no connection to the
        1920s advertising. The logo’s lettering is drawn, not set in either of them.
      </p>
    </>
  )
}

/**
 * The icons, the favicon in a tab and the share images, far down the page and all lazy. Eager, they
 * would also be downloaded by every page that prefetches this one (see LeadImage).
 */
export function DeviceIcons() {
  return (
    <>
      <ul className="idIcons">
        {deviceIcons.map((i) => (
          <li key={i.file}>
            <span className={'idIconFrame' + (i.round ? ' round' : '')}>
              <img src={brandHref(i.file)} alt="" width={i.shown} height={i.shown} style={{ maxWidth: i.shown }} referrerPolicy="no-referrer" loading="lazy" />
            </span>
            <b>{i.name}</b>
            <small>{i.use}</small>
            <Get file={i.file} label="Get" size={i.file.endsWith('.svg') ? undefined : i.size} />
          </li>
        ))}
      </ul>
      <div className="idTab" aria-label="The favicon in a browser tab, at its real size" role="img">
        <span className="idTabItem">
          <img src={brandHref('favicon.svg')} alt="" width={16} height={16} referrerPolicy="no-referrer" loading="lazy" />
          The Davis Islands Project
        </span>
        <span className="idTabItem quiet">
          <img src={brandHref('favicon.svg')} alt="" width={16} height={16} referrerPolicy="no-referrer" loading="lazy" />
          Places · The Davis Islands Project
        </span>
      </div>
      <h3 className="idSub">Sharing</h3>
      <ul className="idSocial">
        {socialImages.map((s) => (
          <li key={s.file} className={s.size[0] === s.size[1] ? 'square' : 'wide'}>
            <img src={brandHref(s.file)} alt="" width={s.size[0]} height={s.size[1]} referrerPolicy="no-referrer" loading="lazy" />
            <b>{s.name}</b>
            <small>{s.use}</small>
            <Get file={s.file} label="Get" size={s.size} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Every file, for the reader who only came to download. */
export function Downloads() {
  const rows: { name: string; files: { file: string; size?: [number, number] }[] }[] = [
    ...configurations.flatMap((c) =>
      [c.light, c.dark].map((a) => ({
        name: a.name,
        files: [{ file: a.file }, ...(a.png ? [{ file: a.png, size: a.pngSize }] : [])],
      })),
    ),
    { name: 'Favicon', files: [{ file: 'favicon.svg' }] },
    { name: 'Square icon, green and light', files: [{ file: 'icon-square.svg' }, { file: 'icon-square-light.svg' }] },
    { name: 'App icons', files: deviceIcons.filter((i) => i.file.endsWith('.png')).map((i) => ({ file: i.file, size: i.size })) },
    { name: 'App icon artwork', files: [{ file: 'app-icon.svg' }, { file: 'maskable-icon.svg' }] },
    { name: 'Link previews', files: [{ file: 'og-image.png', size: [1200, 630] }, { file: 'og-image.svg' }, { file: 'og-image-dark.png', size: [1200, 630] }, { file: 'og-image-dark.svg' }] },
    { name: 'Profile pictures', files: [{ file: 'social-avatar.png', size: [512, 512] }, { file: 'social-avatar-light.png', size: [512, 512] }] },
  ]
  return (
    <table className="idDownloads">
      <caption className="srOnly">Every file of the identity</caption>
      <thead>
        <tr>
          <th scope="col">Asset</th>
          <th scope="col">Files</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.name}>
            <th scope="row">{r.name}</th>
            <td>
              {r.files.map((f) => (
                <Get key={f.file} file={f.file} label={f.file} size={f.size} />
              ))}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function Usage() {
  return (
    <div className="idUsage">
      <div className="idDo">
        <h3>Do</h3>
        <ul>
          <li>Use the SVG files on screen. Use the PNG copies only where SVG is not accepted.</li>
          <li>Size the logo by its height and keep its proportions. On the website it is 56 px tall on a desktop, 52 px on a tablet and 46 px on a phone; the single-line logo is never under 24 px tall.</li>
          <li>Keep clear space on every side of at least a quarter of the logo’s height, free of text and edges.</li>
          <li>Use the green logo on ivory or white, and the ivory logo on forest green or a dark, quiet photograph.</li>
          <li>Where the whole logo would be too small to read, use the island emblem alone.</li>
        </ul>
      </div>
      <div className="idDont">
        <h3>Don’t</h3>
        <ul>
          <li>Redraw, retype or respace the lettering, or set the name in another typeface beside the emblem.</li>
          <li>Stretch, squash, rotate, outline or add shadows to the logo.</li>
          <li>Recolour it in anything but forest green or warm ivory, or put the green version on a dark or busy ground.</li>
          <li>Present the lettering or the emblem as a 1920s logo. They are a modern reconstruction (see “Where it comes from”).</li>
        </ul>
      </div>
    </div>
  )
}
