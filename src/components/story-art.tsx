// Decorative chapter illustrations. These scenes don't represent surveyed buildings.
function Palm({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g fill="#144b46" transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-6 0Q-23 -87 2 -163Q-14 -89 6 0Z" />
      {[-104, -76, -42, 5, 52, 86, 117].map((angle) => (
        <path
          key={angle}
          transform={`translate(2 -159) rotate(${angle})`}
          d="M0 0 Q-25 -47 -5 -85 Q-4 -67 5 -54 L-1 -57 Q12 -36 0 0"
        />
      ))}
    </g>
  )
}

function Pool() {
  return (
    <>
      <path fill="#a5cec8" d="M0 0H660V400H0Z" />
      <circle fill="#ffdf94" cx="441" cy="111" r="69" />
      <path
        fill="#f9efcd"
        d="M0 86H232Q206 72 180 75Q150 44 106 66Q72 54 53 77ZM660 145H477Q509 129 550 132Q575 114 623 129Z"
      />
      <path fill="#608f74" d="M0 212 Q133 142 271 199 Q407 162 478 204 Q544 140 660 174V240H0Z" />
      <Palm x={555} y={212} scale={0.75} />
      <Palm x={615} y={215} scale={0.54} />
      <path fill="#ffedc9" d="M0 121H329V218H660V255H0Z" />
      <path fill="#bc5e40" d="M0 96H305L345 125H0Z" />
      <path fill="#e49a64" d="M0 125H330V132H0Z" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${i * 68 - 8} 0)`}>
          <path fill="#ce8257" d="M0 222V174a27 27 0 0 1 54 0V222Z" />
          <path fill="#235653" d="M0 222V174Q0 151 27 147Q44 154 44 174V222Z" />
          <path fill="#52887e" d="M0 222V195L44 184V222Z" />
        </g>
      ))}
      <path fill="#e0b486" d="M0 222H331L435 245H0Z" />
      <path fill="#b05437" d="M0 238H660V245H0Z" />
      <Palm x={84} y={230} scale={0.92} />
      <path fill="#167e7c" d="M0 253H660V400H0Z" />
      <path fill="#43a7a1" d="M0 263H660V400H520L105 295Z" />
      <path fill="#fff3d2" d="M0 400V312L660 252V263L50 400Z" />
      <path fill="#da8261" d="M0 400V321L660 256L0 380Z" />
      <path
        fill="none"
        stroke="#b0e7d9"
        strokeWidth="3"
        d="M0 272h122m64 0h87m87 18h49m25 0h21M330 310h110m43 0h33M201 367h110m72 0h44m93 -22h76m-240 -9h33M98 284h56"
      />
      <path
        fill="none"
        stroke="#154544"
        strokeWidth="7"
        d="M116 331V264a23 23 0 1 1 46 0V364M222 319V252a23 23 0 1 1 46 0V352M162 343L268 331"
      />
      <path
        fill="none"
        stroke="#fff1cf"
        strokeWidth="4"
        d="M113 330V263a23 23 0 1 1 46 0V362M219 317V251a23 23 0 1 1 46 0V350M159 340L265 328"
      />
    </>
  )
}

function Runway() {
  return (
    <>
      <path fill="#a3523d" d="M0 0H660V400H0Z" />
      <circle cx="216" cy="203" r="91" fill="#ffd68f" />
      <path fill="#eb9564" d="M0 141H485L0 185ZM660 169L254 201H660Z" />
      <path fill="#285c5a" d="M0 224Q122 196 254 229Q394 201 660 220V400H0Z" />
      <path fill="#123b3b" d="M0 400L318 231H342L660 400Z" />
      <path
        fill="none"
        stroke="#ffdb92"
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray="1 32"
        d="M0 385L305 234M660 385L355 234"
      />
      <path
        fill="#ffedc9"
        d="M328 258H332L334 277H326ZM325 299H335L339 331H321ZM320 361H340L345 400H315Z"
      />
      <path
        fill="#143f41"
        transform="rotate(-13 352 114)"
        d="M183 113L321 97L331 91L340 38H350L363 91L372 97L514 113V119L372 115Q349 147 324 115L183 119ZM300 74L384 74V80L300 80Z"
      />
    </>
  )
}

function Storm() {
  return (
    <>
      <path fill="#719994" d="M0 0H660V400H0Z" />
      <path
        fill="#3e726f"
        d="M0 148V0H660V34Q607 73 544 67Q498 108 423 88Q324 148 202 95Q132 152 0 148Z"
      />
      {Array.from({ length: 26 }, (_, i) => (
        <path key={i} stroke="#aec9b9" d={`M${i * 29} ${74 + (i % 5) * 21}l-55 93`} />
      ))}
      <path fill="#15494b" d="M0 265H114V199H256V127H416V164H526V230H660V400H0Z" />
      <path fill="#f1cca0" d="M246 119H425V129H246ZM416 158H534V166H416ZM104 193H256V201H104Z" />
      {Array.from({ length: 70 }, (_, i) => (
        <rect
          key={i}
          width="13"
          height="14"
          x={273 + (i % 10) * 24}
          y={179 + Math.floor(i / 10) * 22}
          fill={i % 3 && i % 7 ? '#477671' : '#ffcc80'}
        />
      ))}
      <path fill="#e6ab6e" d="M130 217H237V231H130ZM130 247H237V261H130Z" />
      <path fill="#367476" d="M0 310Q69 282 148 314T321 313T484 301T660 312V400H0Z" />
      <path
        fill="none"
        stroke="#adcbbb"
        strokeWidth="4"
        d="M0 328Q81 299 158 332T326 331T475 319T660 330M24 364Q86 338 167 367M339 376Q427 340 517 370"
      />
      <Palm x={92} y={302} scale={0.69} />
    </>
  )
}
function Auction() {
  return (
    <>
      <rect width="660" height="400" fill="#124b46" />
      <circle cx="95" cy="166" r="57" fill="#ffdb8c" />
      <path fill="#85b6ac" d="M0 211 Q92 189 185 213 T400 208 V400 H0Z" />
      <path fill="#e8ba80" d="M0 285 Q160 186 308 253 L356 400 H0Z" />
      <Palm x={123} y={300} scale={1.02} />
      <g transform="rotate(-5 420 200)">
        <rect x="215" y="42" width="390" height="320" fill="#aa5139" rx="5" />
        <rect x="205" y="32" width="390" height="320" fill="#fff2d7" rx="5" />
        <text x="236" y="93" fill="#124b46" fontFamily="Georgia,serif" fontSize="48">
          1954
        </text>
        <path stroke="#aa5139" strokeWidth="4" d="M356 79H563" />
        {Array.from({ length: 73 }, (_, i) => (
          <circle
            key={i}
            cx={242 + (i % 10) * 35}
            cy={126 + Math.floor(i / 10) * 28}
            r={9}
            fill={i < 56 ? '#aa5139' : 'none'}
            stroke="#aa5139"
            strokeWidth="2"
          />
        ))}
      </g>
    </>
  )
}
function Crash() {
  return (
    <>
      <path fill="#d7e4dc" d="M0 0H660V400H0Z" />
      <path fill="#8fb3a8" d="M0 248H660V400H0Z" />
      <path fill="#c9b48a" d="M0 268H660V292H0Z" />
      <path fill="#f3ead4" d="M78 168H250V292H78Z" />
      <path fill="#a65032" d="M68 168L164 108L260 168Z" />
      <path fill="#114933" d="M148 214H180V292H148Z" />
      <path fill="#114933" d="M98 196H128V226H98ZM200 196H230V226H200Z" />
      <path fill="#3d4a46" d="M310 214L470 198L492 214L468 236L318 248Z" />
      <path fill="#2a3330" d="M448 176L468 214L448 214Z" />
      <circle cx="548" cy="92" r="36" fill="#f0d7a2" />
    </>
  )
}
const scenes = { auction: Auction, pool: Pool, storm: Storm, runway: Runway, crash: Crash }
export function StoryArt({ scene }: { scene: keyof typeof scenes }) {
  const Scene = scenes[scene]
  return (
    <svg className="storyArt" aria-hidden="true" viewBox="0 0 660 400">
      <Scene />
    </svg>
  )
}
