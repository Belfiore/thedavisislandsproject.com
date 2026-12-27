import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Compass } from 'lucide-react'
import { Photo } from '@/components/archive'
import { collection } from '@/content/photographs'
import { directory } from '@/content/directory'
import { Evidence, Observation } from '@/components/evidence'
import { claim, source } from '@/content/evidence'
import { seriesClaim, seriesSource } from '@/content/creation'
import { buildoutSources } from '@/content/buildout'
import { stories } from '@/content/stories'
import { illustrative } from '@/atlas/day-rhythm'
import { brandHref } from '@/content/brand-identity'

export const metadata = {
  title: 'About',
  description:
    'Why we are gathering the photographs, places and stories of Davis Islands in Tampa, Florida.',
  alternates: { canonical: '/about' },
}

// Flat colors for the drawings. They sit between the site’s ivory, teal and terracotta.
const c = {
  ink: '#114933',
  leaf: '#2f6f5e',
  sage: '#9dbb9f',
  bay: '#c5dcd2',
  deep: '#a9cabf',
  sand: '#ecdab2',
  wall: '#fffaf0',
  clay: '#c26a48',
  sun: '#eeb48f',
}

const frond = 'M0 0C13-21 43-25 63 3C45-9 20-8 0 0Z'
/** A palm standing on x, y. The trunk is 120 units tall before scaling. */
function Palm({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-5 1C-5-44 0-86 9-121L14-119C7-84 5-44 6 1Z" fill={c.ink} />
      <g transform="translate(11 -120)">
        {[-64, -30, 8].map((turn, i) => (
          <g key={turn} fill={i === 1 ? c.leaf : c.ink}>
            <path d={frond} transform={`rotate(${turn}) scale(${i === 0 ? 0.82 : 1})`} />
            <path
              d={frond}
              transform={`scale(-1 1) rotate(${turn + 4}) scale(${i === 0 ? 0.78 : 0.95})`}
            />
          </g>
        ))}
        <circle cx="-4" cy="5" r="4.5" fill={c.clay} />
        <circle cx="5" cy="6" r="4.5" fill={c.clay} />
      </g>
    </g>
  )
}
function Sailboat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-2-6V-74C18-56 30-34 34-12H-2Z" fill={c.wall} />
      <path d="M-7-12V-60C-18-44-26-28-30-12Z" fill={c.sun} />
      <path d="M-38-6H42C36 6 28 10 18 10H-18C-28 10-34 4-38-6Z" fill={c.ink} />
    </g>
  )
}
function Plane({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-7) scale(${s})`}>
      <path d="M-46-18L-34-4H30C42-4 48 2 48 6S40 14 28 14H-20C-36 12-46 2-54-18Z" fill={c.clay} />
      <path d="M-14-16H30V-11H-14ZM4-12H8V-2H4ZM-12 22H30L24 29H-6ZM2 13H6V23H2Z" fill={c.ink} />
      <path d="M50-9V20" stroke={c.ink} strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}
function Drawing({
  box,
  className,
  children,
}: {
  box: string
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      viewBox={box}
      className={className}
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMax slice"
    >
      {children}
    </svg>
  )
}

function IslandScene() {
  return (
    <Drawing box="0 0 1600 400" className="abScene">
      <circle cx="985" cy="205" r="112" fill={c.sun} />
      <Plane x={430} y={70} s={1.05} />
      <path
        d="M1216 92q12-12 22 0q10-12 22 0M1272 122q9-9 17 0q8-9 17 0"
        fill="none"
        stroke={c.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M0 262H1600V400H0Z" fill={c.bay} />
      <path d="M0 262Q150 238 330 262ZM1270 262Q1430 232 1600 250V262Z" fill={c.sage} />
      {/* The island */}
      <path d="M300 322C420 268 560 254 800 254S1190 268 1310 322Z" fill={c.sand} />
      <path d="M352 306C470 262 600 246 800 246S1140 262 1256 306Z" fill={c.sage} />
      {/* A Mediterranean Revival block with its tower */}
      <g>
        <path d="M690 172H868V272H690Z" fill={c.wall} />
        <path d="M680 172L698 152H860L878 172Z" fill={c.clay} />
        <path d="M742 92H802V172H742Z" fill={c.wall} />
        <path d="M734 94L772 64L810 94Z" fill={c.clay} />
        <path
          d="M762 132V118a10 10 0 0 1 20 0V132ZM704 272V234a13 13 0 0 1 26 0V272ZM744 272V234a13 13 0 0 1 26 0V272ZM784 272V234a13 13 0 0 1 26 0V272ZM824 272V234a13 13 0 0 1 26 0V272Z"
          fill={c.ink}
        />
        <path
          d="M710 188h14v18h-14zM750 188h14v18h-14zM790 188h14v18h-14zM830 188h14v18h-14z"
          fill={c.deep}
        />
      </g>
      {/* Two small houses */}
      <path d="M948 226H1030V278H948Z" fill={c.wall} />
      <path d="M938 228L958 206H1020L1040 228Z" fill={c.clay} />
      <path d="M980 278V250a10 10 0 0 1 20 0V278Z" fill={c.ink} />
      <path d="M538 232H606V280H538Z" fill={c.wall} />
      <path d="M528 234L546 214H598L616 234Z" fill={c.clay} />
      <path d="M562 280V256a9 9 0 0 1 18 0V280Z" fill={c.ink} />
      <Palm x={650} y={282} s={1.15} flip />
      <Palm x={902} y={284} s={1.32} />
      <Palm x={1072} y={284} s={0.92} />
      <Palm x={1110} y={290} s={0.66} flip />
      <Palm x={490} y={290} s={0.95} />
      <Palm x={452} y={294} s={0.62} flip />
      <path d="M0 330Q200 314 400 330T800 330T1200 330T1600 330V400H0Z" fill={c.deep} />
      <Sailboat x={1330} y={338} s={1.1} />
      <Sailboat x={236} y={324} s={0.72} />
      <path
        d="M560 362h70m18 0h22M930 350h96m16 0h18M1120 378h64M330 382h52m14 0h80M730 384h44"
        stroke={c.wall}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </Drawing>
  )
}

function Porch() {
  return (
    <Drawing box="0 0 320 210">
      <circle cx="236" cy="82" r="42" fill={c.sun} />
      <path d="M14 178Q160 152 306 178Q160 204 14 178Z" fill={c.sage} />
      <Palm x={76} y={178} s={1.02} />
      {[136, 212].map((x) => (
        <g key={x} transform={`translate(${x} 176)`}>
          <path d="M0-62Q18-72 36-62L42-22H-2Z" fill={c.clay} />
          <path
            d="M12-64L10-24M24-64L28-24"
            stroke={c.wall}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M-9-36H4V-31H-9ZM38-36H51V-31H38ZM-6-24H48V-16H-6Z" fill={c.ink} />
          <path d="M-4-33V3M46-33V3" stroke={c.ink} strokeWidth="5" strokeLinecap="round" />
        </g>
      ))}
    </Drawing>
  )
}
function Snapshots() {
  return (
    <Drawing box="0 0 320 210">
      <g transform="rotate(-9 116 108)">
        <path d="M44 48H178V166H44Z" fill={c.wall} stroke={c.sand} strokeWidth="2" />
        <path d="M54 58H168V142H54Z" fill={c.sand} opacity=".62" />
        <path d="M54 124Q110 112 168 126V142H54Z" fill={c.sage} opacity=".45" />
      </g>
      <g transform="rotate(7 206 112)">
        <path d="M128 34H284V180H128Z" fill={c.wall} stroke={c.sand} strokeWidth="2" />
        <path d="M140 46H272V152H140Z" fill={c.bay} />
        <circle cx="238" cy="82" r="18" fill={c.sun} />
        <path d="M140 128H272V152H140Z" fill={c.deep} />
        <path d="M140 140Q190 118 240 138L262 152H140Z" fill={c.sand} />
        <Palm x={182} y={136} s={0.55} />
      </g>
    </Drawing>
  )
}
function Books() {
  return (
    <Drawing box="0 0 320 210">
      <path d="M30 180H290V187H30Z" fill={c.ink} />
      <path d="M62 152H210V180H62Z" fill={c.clay} />
      <path d="M76 126H222V152H76Z" fill={c.leaf} />
      <path d="M56 102H196V126H56Z" fill={c.sun} />
      <path d="M78 152h9v28h-9zM196 126h9v26h-9zM72 102h8v24h-8z" fill={c.wall} />
      <path d="M230 78H252V180H230ZM256 92H276V180H256Z" fill={c.ink} />
      <path d="M230 92h22v7h-22zM256 106h20v6h-20z" fill={c.sun} />
      {/* A loose clipping */}
      <g transform="rotate(-12 128 66)">
        <path d="M88 34H168V92H88Z" fill={c.wall} stroke={c.sand} strokeWidth="2" />
        <path d="M97 44H126V68H97Z" fill={c.deep} />
        <path
          d="M134 46h25M134 55h25M134 64h18M97 76h62M97 84h44"
          stroke={c.sage}
          strokeWidth="3"
        />
      </g>
    </Drawing>
  )
}
function Growing() {
  return (
    <Drawing box="0 0 460 270" className="abGrowing">
      <circle cx="322" cy="112" r="72" fill={c.sun} />
      <path d="M14 238Q230 204 446 238Q230 268 14 238Z" fill={c.sage} />
      <g transform="translate(78 234)" fill={c.leaf}>
        <path d="M-2 2C-3-10-1-20 0-28C3-18 3-8 2 2Z" fill={c.ink} />
        <path d="M0-14C6-32 20-38 32-34C22-28 12-20 0-14ZM0-14C-6-30-18-36-30-30C-20-26-12-20 0-14Z" />
      </g>
      <Palm x={158} y={232} s={0.56} />
      <Palm x={248} y={232} s={1} flip />
      <Palm x={348} y={232} s={1.34} />
    </Drawing>
  )
}

const losses = [
  [
    <Porch key="porch" />,
    'People’s memories',
    'Who lived on the corner? Where did everyone go to swim? A neighbor might remember details that never made it into a book. We want to give those memories a home.',
  ],
  [
    <Snapshots key="snapshots" />,
    'Old photographs',
    'Old photographs end up in drawers and shoeboxes. Some fade, and some are thrown out when a house is cleared. Without a name or a date on the back, even a saved picture can lose its story.',
  ],
  [
    <Books key="books" />,
    'Scattered records',
    'What has been saved is scattered. There’s some at the library, some in books, and a little more in clippings here and there. You have to know where to look, and then how it all fits.',
  ],
] as const

// Each scene is drawn in a 120 × 84 box on the dark timeline band. Every line below restates what
// the linked chapter or record says; the sources are listed at the foot of the page.
const creation = '/stories/creation-1924-1926/'
// The first two moments also carry the catalog's own records: the court opinion that names both
// islands, and the first sale.
const records: Record<string, ReactNode> = {
  'Two muddy islands': (
    <>
      <Evidence id="clm-0003" />
      <Evidence id="clm-0008" />
    </>
  ),
  'An island is sold before it is built': (
    <Observation id="clm-0055">Hyde Park Section · About 300 lots sold in three hours</Observation>
  ),
}
const moments: [date: string, title: string, text: string, link: [string, string], scene: ReactNode][] = [
  [
    'Before 1924',
    'Two muddy islands',
    'There was no Davis Islands yet. Two low islands, Grassy Island and Depot Key, sat in the mud flats off the mouth of the Hillsborough River.',
    [creation + 'two-muddy-islands', 'Read about the two islands'],
    <>
      <path d="M8 62Q34 42 62 62ZM64 66Q88 50 114 66Z" fill={c.sage} />
      <path
        d="M22 54l-4-14M28 52l0-18M34 52l5-15M82 59l-3-11M88 58l1-14M94 59l5-11"
        stroke={c.wall}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M6 74h40m10 0h14m12 0h30" stroke={c.deep} strokeWidth="3" strokeLinecap="round" />
    </>,
  ],
  [
    'October 1924',
    'An island is sold before it is built',
    'On October 4, the first lots sold in about three hours on Franklin Street. Days later, dredges started pumping sand from the bay to make the land.',
    [creation + 'three-hours-on-franklin-street', 'Read about the first sale'],
    <>
      <path d="M14 56H84L76 70H22Z" fill={c.clay} />
      <path d="M26 36H52V56H26Z" fill={c.wall} />
      <path d="M32 42h14v7h-14z" fill={c.ink} />
      <path d="M40 22h8v14h-8z" fill={c.sun} />
      <path
        d="M66 56L92 22L106 60"
        fill="none"
        stroke={c.wall}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M99 60H114L110 70H102Z" fill={c.sand} />
      <path d="M6 76h52m10 0h46" stroke={c.deep} strokeWidth="3" strokeLinecap="round" />
    </>,
  ],
  [
    '1925 to 1926',
    'A neighborhood goes up',
    'Mediterranean Revival hotels, apartments and shops rose along Davis Boulevard, reached by a wooden bridge that opened on November 8, 1924.',
    [creation + 'stucco-arches-and-a-bridge', 'Read about the first buildings'],
    <>
      <path d="M14 42H106V76H14Z" fill={c.wall} />
      <path d="M10 36H110V43H10Z" fill={c.clay} />
      <path
        d="M24 76V62a7 7 0 0 1 14 0V76ZM53 76V62a7 7 0 0 1 14 0V76ZM82 76V62a7 7 0 0 1 14 0V76Z"
        fill={c.ink}
      />
      <path d="M26 30h68v6h-68z" fill={c.deep} />
      <path d="M36 30L48 14L60 30Z" fill={c.sun} />
      <path d="M48 14V30" stroke={c.wall} strokeWidth="2" />
    </>,
  ],
  [
    '1926',
    'The boom breaks, and Davis is lost',
    'Buyers stopped paying, and in August a Boston firm took over the unfinished island. In October, D. P. Davis went overboard from the Majestic in the North Atlantic. His body was never found, and how it happened was never settled.',
    [creation + 'one-third-built-and-gone-at-sea', 'Read about 1926'],
    <>
      <path d="M12 54H108L98 68H22Z" fill={c.wall} />
      <path d="M24 44H94V54H24Z" fill={c.deep} />
      <path d="M38 26h10v18h-10zM58 26h10v18h-10zM78 26h10v18h-10z" fill={c.clay} />
      <path d="M38 26h10v5h-10zM58 26h10v5h-10zM78 26h10v5h-10z" fill={c.ink} />
      <path
        d="M4 76q8-6 16 0t16 0t16 0t16 0t16 0t16 0t16 0"
        fill="none"
        stroke={c.sage}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>,
  ],
  [
    '1927 to 1928',
    'The island is finished',
    'Dredging and the main improvements were done by late 1927. The concrete Davis Islands Bridge was dedicated on May 16, 1928.',
    [creation + 'one-third-built-and-gone-at-sea', 'Read how it was finished'],
    <>
      <path d="M6 44H114V52H6Z" fill={c.wall} />
      <path
        d="M14 52V70M106 52V70M22 52a16 14 0 0 1 32 0ZM66 52a16 14 0 0 1 32 0Z"
        fill="none"
        stroke={c.wall}
        strokeWidth="4"
      />
      <path d="M10 36h4v8h-4zM58 36h4v8h-4zM106 36h4v8h-4z" fill={c.sun} />
      <path d="M4 74h112" stroke={c.deep} strokeWidth="3" strokeLinecap="round" />
    </>,
  ],
  [
    '1945 to 1961',
    'The island fills up',
    'After the war, hundreds of houses went up, many on the old golf course. By 1961, about three quarters of the buildings on the island were already there.',
    ['/explore?year=1957', 'See the island in 1957'],
    <>
      <path d="M10 50L26 38L42 50V72H10ZM46 46L64 32L82 46V72H46ZM86 52L100 42L114 52V72H86Z" fill={c.wall} />
      <path d="M8 50L26 36L44 50ZM44 46L64 30L84 46ZM84 52L100 40L116 52Z" fill={c.clay} />
      <path d="M20 58h8v14h-8zM58 56h10v16h-10zM96 60h8v12h-8z" fill={c.ink} />
      <path d="M6 76H116" stroke={c.sage} strokeWidth="4" strokeLinecap="round" />
    </>,
  ],
]
// The court opinion that names the two islands, the series' sources for 1924 to 1928, and the
// 1961 share (clm-4248: the 1961 directory's 1,510 structures, about 74 percent of the island's
// buildings when Kite-Powell wrote, src-4219).
const timelineClaims = ['clm-0055', 'clm-0044', 'clm-2203', 'clm-9922', 'clm-9919', 'clm-9924', 'clm-9928', 'clm-9915', 'clm-9926']
const references = [
  ...claim('clm-0003').source_refs.map(source),
  ...Array.from(new Set(timelineClaims.flatMap((id) => seriesClaim(id).source_refs))).map(seriesSource),
  ...buildoutSources.filter((s) => s.id === 'src-4219'),
].filter((s, i, all) => all.findIndex((t) => t.id === s.id) === i)

// Styles stay with this page because nothing else on the site uses them.
const css = `
.abHero { background: #f8f5e9; border-bottom: 1px solid var(--line); overflow: hidden; }
.abHero > div { padding: clamp(40px, 4.6vw, 84px) var(--gutter) 0; }
.abHero h1 { margin: 16px 0 0; max-width: 11em; }
.abHero .deck { max-width: 29em; margin: 22px 0 0; }
.abScene { display: block; width: 100%; height: clamp(250px, 27vw, 480px); margin-top: clamp(4px, 1vw, 20px); }
.abIdentity { padding: clamp(40px, 4.6vw, 80px) var(--gutter) 0; }
.abIdentityCard { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: clamp(28px, 4vw, 72px); align-items: center; padding: clamp(28px, 4vw, 64px); background: var(--ink); color: #fbf7ea; border-radius: 22px; text-decoration: none; }
.abIdentityCard:hover .abIdentityGo { text-decoration-thickness: 2px; }
.abIdentityCard:focus-visible { outline: 3px solid var(--accent); outline-offset: 4px; }
.abIdentity .eyebrow { color: #f0bd9c; }
.abIdentity h2 { color: #fbf7ea; margin: 14px 0 18px; font-size: clamp(36px, 4.2vw, 64px); line-height: 1.02; }
.abIdentityText p:not(.eyebrow) { font-size: 18px; line-height: 1.6; color: #dbe6da; max-width: 30em; text-wrap: pretty; }
.abIdentityGo { display: inline-flex; align-items: center; gap: 8px; margin-top: 24px; font: 600 17px/1.2 var(--sans); color: #fbf7ea; text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 1px; }
.abIdentityArt { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; }
.abIdentityArt > div { display: grid; place-items: center; aspect-ratio: 16 / 10; border-radius: 14px; padding: 8%; }
.abIdentityArt .light { background: #f7f3e8; }
.abIdentityArt .dark { background: #0c3a28; border: 1px solid #3b655f; }
.abIdentityArt img { width: 100%; height: auto; }
.abIdentityArt ul { grid-column: 1 / -1; display: flex; gap: 10px; list-style: none; margin: 0; padding: 0; }
.abIdentityArt li { flex: 1; height: 34px; border-radius: 8px; border: 1px solid #3b655f; }
@media (max-width: 900px) { .abIdentityCard { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .abIdentityArt { grid-template-columns: minmax(0, 1fr); } .abIdentityArt .dark { display: none; } }
.abWhy { padding-bottom: clamp(56px, 6vw, 104px); }
.abWhy > h2 { max-width: 15em; }
.abLosses { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 48px clamp(32px, 4.5vw, 84px); margin-top: clamp(34px, 3.6vw, 60px); }
.abLosses svg { display: block; width: 100%; max-width: 340px; height: auto; margin-bottom: 22px; }
.abLosses p, .abTogether p:not(.eyebrow), .abNext p { font-size: 18px; line-height: 1.6; color: #314d45; text-wrap: pretty; }
.abLosses h3 { margin-bottom: 12px; }
.abTogether { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr); gap: clamp(36px, 6vw, 110px); align-items: center; padding: 0 var(--gutter) clamp(60px, 7vw, 120px); }
.abTogether h2 { margin-bottom: 22px; }
.abTogether p + p, .abNext p + p { margin-top: 16px; }
.abTogether p a, .abTime p a, .abNotes p a, .abNotes li a { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
.abTime { background: var(--ink); color: #fbf7ea; padding: clamp(56px, 6vw, 104px) var(--gutter); }
.abTimeHead { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px clamp(36px, 6vw, 110px); align-items: start; }
.abTimeHead p { font-size: 18px; line-height: 1.6; color: #dbe6da; max-width: 34em; text-wrap: pretty; }
.abTime ol { list-style: none; margin: clamp(38px, 4vw, 66px) 0 0; padding: 0; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 48px 0; }
.abTime li { padding-right: clamp(16px, 1.8vw, 34px); }
.abTime li > svg { display: block; width: 120px; height: 84px; }
.abTime .abDate { display: block; position: relative; border-top: 1px solid #5d827a; margin: 18px calc(-1 * clamp(16px, 1.8vw, 34px)) 10px 0; padding-top: 18px; font: 650 14px/1.4 var(--sans); color: #f0bd9c; }
.abTime .abDate:before { content: ''; position: absolute; top: -5px; left: 0; width: 9px; height: 9px; border-radius: 50%; background: #f0bd9c; }
.abTime li:last-child .abDate { margin-right: 0; }
.abTime h3 { font-size: 25px; margin-bottom: 9px; }
.abTime li p { font-size: 15px; line-height: 1.55; color: #dbe6da; text-wrap: pretty; }
.abTime .statement { padding: 0; border: 0; }
.abTime .factText, .abTime li > div { font: 400 15px/1.55 var(--sans); color: #dbe6da; }
.abTime li > div { display: grid; gap: 12px; justify-items: start; }
.abTime li > div > p { margin: 0; }
.abTime .sourceLinks { margin: 5px 0; gap: 4px 10px; }
.abTime .sourceLinks a { color: #fbf7ea; }
.abTime .claimKey { display: block; margin: 0 0 8px; color: #b7cec3; }
.abTime .evidenceLabel { color: #f0bd9c; }
.abTime li > div > a { display:inline-block; font-size:14px; text-decoration:underline; text-underline-offset:3px; color:#f0bd9c; }
.abTime a:hover { color: #f0bd9c; }
.abNext { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(36px, 6vw, 110px); align-items: center; background: #e6ecdf; padding: clamp(50px, 5.4vw, 96px) var(--gutter); }
.abNext h2 { margin-bottom: 20px; }
.abNext p { max-width: 34em; }
.abGrowing { display: block; width: 100%; max-width: 560px; height: auto; margin-inline: auto; }
.abNotes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px clamp(32px, 4.5vw, 84px); }
.abNotes h2 { font-size: 25px; margin-bottom: 14px; }
.abNotes p, .abNotes li { font-size: 15px; line-height: 1.6; color: var(--muted); }
.abNotes p + p { margin-top: 12px; }
.abNotes ul { list-style: none; margin: 0; padding: 0; }
.abNotes li + li { margin-top: 9px; }
#map { scroll-margin-top: 24px; }
@media (max-width: 1180px) {
  .abTime ol { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .abTime li:nth-child(3) .abDate { margin-right: 0; }
}
@media (max-width: 780px) {
  .abLosses, .abTogether, .abTimeHead, .abNext, .abNotes { grid-template-columns: minmax(0, 1fr); }
  .abHero h1 { font-size: clamp(46px, 13vw, 78px); }
  .abLosses { gap: 44px; }
  .abLosses svg { max-width: 290px; }
  .abLosses p, .abTogether p:not(.eyebrow), .abNext p, .abTimeHead p { font-size: 17px; }
  .abTime ol { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .abTime li { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 0 20px; padding: 24px 0; border-top: 1px solid #3b655f; }
  .abTime li > svg { width: 84px; height: 59px; grid-row: 1 / span 3; }
  .abTime .abDate { border: 0; margin: 0 0 6px; padding: 0; }
  .abTime .abDate:before { display: none; }
  .abNext .abGrowing { order: 2; max-width: 360px; }
}
`

export default function About() {
  return (
    <>
      <style>{css}</style>
      <section className="abHero">
        <div>
          <p className="eyebrow">About the project</p>
          <h1>Before the stories slip away</h1>
          <p className="deck">
            The history of Davis Islands is getting harder to find. We’re bringing it together in
            one place, while we still can.
          </p>
        </div>
        <IslandScene />
      </section>

      <section className="abIdentity" id="identity" aria-labelledby="ab-identity">
        <Link className="abIdentityCard" href="/about/branding">
          <div className="abIdentityText">
            <p className="eyebrow">Our logo, colours and type</p>
            <h2 id="ab-identity">The Project’s Visual Identity</h2>
            <p>
              Our logo is lettered after the way D. P. Davis Properties lettered the island’s name in
              1924 and 1925. See where each part comes from, and download every logo and icon.
            </p>
            <span className="abIdentityGo">
              See the visual identity <ArrowRight size={18} aria-hidden />
            </span>
          </div>
          <div className="abIdentityArt" aria-hidden="true">
            <div className="light">
              <img src={brandHref('logo-header.svg')} alt="" width={892} height={325} />
            </div>
            <div className="dark">
              <img src={brandHref('logo-header-inverse.svg')} alt="" width={892} height={325} />
            </div>
            <ul>
              <li style={{ background: '#f7f3e8' }} />
              <li style={{ background: '#114933' }} />
              <li style={{ background: '#a65032' }} />
            </ul>
          </div>
        </Link>
      </section>

      <section className="wrap abWhy">
        <h2>A neighborhood can forget</h2>
        <div className="abLosses">
          {losses.map(([drawing, title, text]) => (
            <div key={title}>
              {drawing}
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="abTogether">
        <Photo id={2390} />
        <div>
          <h2>Photographs, maps and dates in one place</h2>
          <p>
            An old photograph is nice to look at on its own. Set it on a map, beside a date and the
            building that stands there today, and you begin to see how the neighborhood came to be.
          </p>
          <p>
            That’s what we’re making here. You can move around the island in the{' '}
            <Link href="/explore">3D atlas</Link>, look closely at{' '}
            <Link href="/archive">the photographs</Link> and read{' '}
            <Link href="/stories">the stories</Link> behind them.
          </p>
          <p>
            We hope it changes an ordinary walk down East Davis Boulevard. When you know what came
            before, it’s easier to appreciate the island, and the community that grew up on it.
          </p>
        </div>
      </section>

      <section className="abTime">
        <div className="abTimeHead">
          <h2>How Davis Islands came to be</h2>
          <p>Six moments, from two muddy islands in the bay to the neighborhood it is today.</p>
        </div>
        <ol>
          {moments.map(([date, title, text, [href, label], scene]) => (
            <li key={title}>
              <Drawing box="0 0 120 84">{scene}</Drawing>
              <p className="abDate">{date}</p>
              <h3>{title}</h3>
              <div>
                <p>{text}</p>
                {records[title]}
                <Link href={href}>{label}</Link>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="abNext">
        <Growing />
        <div>
          <h2>What’s here so far</h2>
          <p>
            There’s a lot more to come. Today you’ll find {collection.length} photographs,{' '}
            {directory.length} places and {stories.length} stories. We’re adding to them as we track
            down more pictures, addresses and dates.
          </p>
          <p>
            If your family has an album or a good island story, please hold on to it. We’d love to
            make room for it here.
          </p>
          <div className="actions">
            <Link className="primary" href="/explore">
              <Compass size={20} />
              Explore the island
            </Link>
            <Link className="secondary" href="/archive">
              See the photographs <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      <section className="wrap abNotes">
        <div>
          <h2 id="map">Reading the map</h2>
          <p>
            The cover is an AI-assisted illustration based on the island outline. Its buildings,
            boats and labels are artistic interpretations, and so are the drawings on this page. The{' '}
            <Link href="/explore">3D atlas</Link> draws today’s buildings on City of Tampa outlines,
            and where the City has none on outlines read from the 2025 USGS lidar survey or taken from
            OpenStreetMap. The shore, the slopes and heights of the roofs, the docks, most fences and
            hedges and the places of the trees are measured from the same lidar. Roof colours,
            streets, drives, pools and the paint on courts and runways are read from Hillsborough
            County’s aerial of the winter of 2022 to 2023, so anything finished since may be out of
            date. Wall colours and windows are read from photographs
            where a wall could be seen. Where nothing shows a detail, the atlas draws an ordinary
            one and its records mark it as an estimate: most windows, many wall colours and the
            kinds of most trees are such estimates. The boats at the private docks and
            the City’s marina lie where the lidar has them in January 2025, and those at the yacht
            club where the aerial has them on one winter day. No boat stands for a named vessel. What the waterfront
            research found is on each{' '}
            <Link href="/explore?landmark=tgh">landmark card</Link>.
          </p>
          <p>
            On today’s map the light follows the time of day in Tampa, or a time you choose. The
            sun’s height and direction, sunrise and sunset are computed for the date. {illustrative}{' '}
            Nothing that moves there is a real car, boat, aircraft or person, none is labelled, and
            none is drawn for an earlier year. The one figure that moves in an earlier year is Helen
            Wainwright, drawn swimming around the islands in 1926: an illustration, not her recorded
            course. Aircraft and helicopters are drawn far more often than
            they fly: an aircraft is always in the circuit at Peter O. Knight Airport, a helicopter
            lands at Tampa General every few minutes, and helicopter tours circle the island toward
            sunset. None follows a schedule or stands for any operator. The hospital’s two rooftop
            pads are drawn where the lidar of January 2025 shows them; the aerial is older than they
            are. That tours lift from a pad
            painted by the airport’s ramp is the atlas’s own choice. Cruise ships
            come up the ship channel east of the island in the early morning and sail in the
            afternoon, each with a tug and a police boat, and a freighter, a tanker and a barge come
            and go on the atlas’s own hours. None is a real ship or any line’s, and no sailing list
            was read. The shores beyond the island and the channel the ships keep to are drawn from
            NOAA’s nautical charts and are not for navigation. Seen from
            far off, everything that moves is drawn larger than life so that it can be found. On a
            device set to reduce motion it all stands still, and{' '}
            <Link href="/explore?life=0">the map can be opened without it</Link>: the swimmer of
            1926 is then drawn but does not move.{' '}
            The street lamps that glow after dark stand where the City’s list, the Village survey
            or the aerial has a lamp. How bright they are, and their warm light, are the atlas’s
            own. A lit window is drawn by rule: it marks nobody’s lights, and on most houses not a
            real window either. A berth left empty by day, a lit cabin and a masthead
            lamp at a mooring are drawn by rule too, and say nothing about any real boat.
          </p>
          <p>
            The earliest views use approximate chart traces. The{' '}
            <Link href="/explore?year=1927">Young plan</Link> is an approximate outline based on a
            preview. The years from 1928 to 1941 are drawn on the shoreline of the 1942 survey without what
            the 1927 plan does not have, and later years on the last government map before them, of
            1942, 1954, 1969, 1981 or 1995. Only today’s map, and the Village view in every year, stands on
            today’s shore. The pool model is
            illustrative.
          </p>
        </div>
        <div>
          <h2>Photographs and map data</h2>
          <p>
            Our first collection comes from the{' '}
            <a href="https://hcplc.org/research/burgert">
              Burgert Brothers Photographic Collection
            </a>
            . Select the credit under any photograph to see the library’s original record.
          </p>
          <p>
            Map data ©{' '}
            <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. The{' '}
            <a href="/atlas.json" download>
              adapted geographic dataset
            </a>{' '}
            is available under the{' '}
            <a href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</a>.
          </p>
        </div>
        <div>
          <h2>Sources for the timeline</h2>
          <ul>
            {references.map(({ id, title, href }) => (
              <li key={id}>
                <a href={href} data-source-id={id}>
                  {title} <ArrowUpRight size={14} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
