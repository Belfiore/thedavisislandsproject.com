// The largest rendition of a picture that its repository serves and that the site may show, used
// only once a reader zooms in. Only open repositories are upgraded, and only to another size of the
// same file: a library IIIF image at its full size, an Internet Archive book page at full size, a
// Wikimedia Commons picture's original. Anything else (a credited third-party picture, a USF or
// Digital Commonwealth preview with no documented larger size) keeps the address research verified.

const hcplcIiif = /^(https:\/\/digitalcollections\.hcplc\.org\/iiif\/2\/[^/]+)\/full\/[^/]+\/0\/default\.jpg$/
const archivePage = /^(https:\/\/archive\.org\/download\/[^/]+\/page\/n\d+)_w\d+\.jpg$/
const wikimediaThumb =
  /^https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)\/[^/]+$/

/** Wikimedia sends the original when it is asked for a file with no width. */
const wikimediaPage = /^(https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/[^?]+)\?width=\d+$/

/**
 * The library's own scan of a Burgert photograph. A requested width larger than that scan is refused,
 * while the scan itself and the 480-pixel thumbnail are served. Null when `src` is already the scan,
 * or is not a library picture.
 */
export function libraryScan(src: string | null | undefined): string | null {
  if (!src) return null
  const url = src.split('#')[0]
  const iiif = url.match(hcplcIiif)
  if (!iiif) return null
  const full = iiif[1] + '/full/full/0/default.jpg'
  return full === url ? null : full
}

/** The full-size address for `src`, or null when there is none larger that the site may use. */
export function fullResolution(src: string | null | undefined): string | null {
  if (!src) return null
  const url = src.split('#')[0]
  const iiif = url.match(hcplcIiif)
  if (iiif) {
    const full = iiif[1] + '/full/full/0/default.jpg'
    return full === url ? null : full
  }
  const page = url.match(archivePage)
  if (page) return page[1] + '.jpg'
  const thumb = url.split('?')[0].match(wikimediaThumb)
  if (thumb) return `https://upload.wikimedia.org/wikipedia/commons/${thumb[1]}/${thumb[2]}/${thumb[3]}`
  const named = url.match(wikimediaPage)
  if (named) return named[1]
  return null
}
