// The two sizes a gallery picture is offered at, each with its true width. A browser lays the picture out
// by that width, so a file named wider than it is leaves its frame half empty. The library sends what it is
// asked for. Wikimedia sends the next of its own sizes, which its address names or rounds up to.
const sent: Record<string, number> = { 250: 250, 330: 330, 480: 500, 800: 960, 1200: 1280 }

const widthOf = (url: string, asked: number) => {
  const cut = /^https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/(\d+)px-[^/]+$/.exec(url)
  const page = /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/[^?]+\?width=(\d+)$/.exec(url)
  return cut ? Number(cut[1]) : ((page && sent[page[1]]) ?? asked)
}

/** The srcset for a picture that has a smaller rendition of the same item, or nothing when it has none. */
export const sourceSet = (small: string | null | undefined, whole: string) =>
  small && small !== whole ? `${small} ${widthOf(small, 480)}w, ${whole} ${widthOf(whole, 1200)}w` : undefined
