/** One photograph as the gallery and the sidebar show it: the picture, what it shows and whose it is. */
export type GalleryItem = {
  /** The research asset id, kept on the page as `data-asset`. */
  id: string
  /** The picture research verified, from its repository's own address. */
  src: string
  srcSet?: string
  /** A smaller rendition of the same item, for previews and thumbnails. */
  thumb?: string
  /** What the picture shows, for readers who cannot see it. */
  alt: string
  /** The date at the precision the record gives it: "16 November 1926", "1926". */
  date: string
  /** The four-digit year of the date, for comparing with the map. */
  year: number
  /** The archive's description, or the project's caption. */
  title: string
  /** A qualification of the date or the picture, such as a disputed catalog date. */
  note?: string
  /** The photographer or studio. */
  creator?: string
  /** The archive or institution credit, in full. */
  credit: string
  /** The rights statement or licence. */
  rights?: string
  rightsHref?: string
  /** The repository's record of the picture. */
  source?: string
  sourceLabel?: string
  /** The photograph's own page on this site, where it has one. */
  page?: string
}
