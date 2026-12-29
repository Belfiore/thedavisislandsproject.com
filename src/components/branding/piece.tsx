// One framed piece from the branding archive, as /branding and /about/branding hang it: the picture
// in its mat, opening the lightbox in place, with a short caption. Server component; the link that
// opens the lightbox is the client part.
import { item } from '@/content/branding'
import { Artwork, ItemLink } from './exhibit'

/** The library's credit, without the trailing rights code that the lightbox spells out. */
export const shortCredit = (credit: string) => credit.replace(/\s*\((?:NoC-US|CC [^)]+|Public Domain Mark [^)]+)\)\.?$/, '').replace(/\.$/, '')

export function Piece({
  id,
  sequence,
  caption,
  eager = false,
  credit = false,
  className = '',
}: {
  id: string
  sequence?: string[]
  caption?: string
  eager?: boolean
  /** Show the holder's credit under the date, for pieces shown outside the exhibition's own rooms. */
  credit?: boolean
  className?: string
}) {
  const it = item(id)
  return (
    <figure className={'piece ' + className}>
      <ItemLink id={id} sequence={sequence} className="pieceLink">
        <span className="srOnly">Open </span>
        <span className="mat">
          <Artwork item={it} eager={eager} />
        </span>
      </ItemLink>
      <figcaption>
        <span className="pieceTitle">{caption ?? it.short_title}</span>
        <span className="pieceDate">{it.date_label}</span>
        {credit && <span className="pieceCredit">{shortCredit(it.credit_line)}</span>}
      </figcaption>
    </figure>
  )
}
