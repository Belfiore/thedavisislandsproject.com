'use client'
import { useState } from 'react'
import { ChevronDown, Navigation } from 'lucide-react'
import { presets, type LandmarkId } from '@/atlas/landmarks'

/**
 * The row of waterfront landmarks the map can fly to. On a phone it folds to one button, so the
 * map keeps its room.
 */
export function LandmarkStrip({ active, visit }: { active?: LandmarkId; visit: (id: LandmarkId) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <nav className={'landmarkStrip' + (open ? ' unfolded' : '')} aria-label="Jump to landmark">
      <button className="fold" aria-expanded={open} aria-controls="landmark-presets" onClick={() => setOpen(!open)}>
        <Navigation size={14} aria-hidden="true" />
        <span>Jump to landmark</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <span className="lead" aria-hidden="true">
        <Navigation size={13} /> Jump to
      </span>
      <ul id="landmark-presets">
        {presets.map((p) => (
          <li key={p.id}>
            <button
              aria-pressed={active === p.id}
              data-preset={p.id}
              onClick={() => {
                setOpen(false)
                visit(p.id)
              }}
            >
              {p.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
