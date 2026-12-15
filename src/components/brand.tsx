import Link from 'next/link'
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="The Davis Islands Project home">
      <svg viewBox="0 0 68 64" fill="currentColor" aria-hidden="true">
        <defs>
          <g id="palm">
            <path d="M-6 35Q-7 16 0 0Q-4 18-2 35Z" />
            <path id="frond" d="M0 0Q-9-12-21 0L-15-2L-16-1L-12-2L-13 0L-9-2L-9-.6L-6-1.6L-5-.5Z" />
            <use href="#frond" transform="rotate(-29)" />
            <use href="#frond" transform="rotate(31) scale(.9)" />
            <use href="#frond" transform="rotate(-62) scale(.76)" />
            <use href="#frond" transform="scale(-1 1) rotate(18)" />
            <use href="#frond" transform="scale(-1 1) rotate(-18) scale(1.04)" />
            <use href="#frond" transform="scale(-1 1) rotate(-51) scale(.92)" />
            <use href="#frond" transform="scale(-1 1) rotate(54) scale(.6)" />
          </g>
        </defs>
        <use href="#palm" transform="translate(26 19) rotate(2)" />
        <use href="#palm" transform="translate(49 31) scale(-.62 .62)" />
        <path d="M4 52Q17 49 20 49L17 44L22 47L23 43L26 48L31 45L30 48Q46 47 64 52Z" />
        <path
          d="M4 55h29m6 0h21m-46 4h12m5 0h21M24 62h17"
          stroke="currentColor"
          fill="none"
          strokeWidth="1.4"
        />
      </svg>
      <span>
        The Davis Islands
        <br />
        <em>Project</em>
      </span>
    </Link>
  )
}
