import Link from 'next/link'

/**
 * The project's logo, as supplied in the island identity (public/brand). It is shown as the file
 * itself, never redrawn: the primary horizontal logo in the header at every width, and its ivory
 * version on the green footer. Sizes are set in CSS by height, so the proportions always hold.
 */
export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" className={'brand' + (inverse ? ' inverse' : '')} aria-label="The Davis Islands Project home">
      <img
        src={inverse ? '/brand/logo-header-inverse.svg' : '/brand/logo-header.svg'}
        alt=""
        width={892}
        height={325}
        decoding="async"
      />
    </Link>
  )
}
