'use client'
// Where the reader is, only after they ask. The browser asks for leave; the place it gives is held in
// this page's memory while the tour is open. It is not stored, logged or sent anywhere.
import { useCallback, useEffect, useRef, useState } from 'react'
import { LocateFixed, LocateOff } from 'lucide-react'
import type { Point } from '@/content/tour'
import { distance } from '@/content/tour'
import { apart } from '@/content/tour/ground'

type Fix = { at: Point; within: number }
export type Where = { on: boolean; fix: Fix | null; trouble: string | null; start: () => void; stop: () => void }

export function useWhere(): Where {
  const [on, setOn] = useState(false),
    [fix, setFix] = useState<Fix | null>(null),
    [trouble, setTrouble] = useState<string | null>(null)
  const watching = useRef<number | null>(null)
  const quit = useCallback(() => {
    if (watching.current !== null) navigator.geolocation.clearWatch(watching.current)
    watching.current = null
  }, [])
  const stop = useCallback(() => {
    quit()
    setOn(false)
    setFix(null)
    setTrouble(null)
  }, [quit])
  const start = useCallback(() => {
    setTrouble(null)
    if (!('geolocation' in navigator)) return setTrouble('This browser cannot find where you are. The map and the directions still work.')
    quit()
    setOn(true)
    watching.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setTrouble(null)
        setFix({ at: [coords.longitude, coords.latitude], within: coords.accuracy })
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          quit()
          setOn(false)
          setFix(null)
          setTrouble('Your browser did not share your location. The map and the directions still work without it.')
        } else {
          // An old dot would say that they are still there.
          setFix(null)
          setTrouble('No clear signal right now. The map and the directions still work without it.')
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    )
  }, [quit])
  useEffect(() => quit, [quit])
  return { on, fix, trouble, start, stop }
}

/** A fix worse than this, in metres, says which street at best. */
const ROUGH = 60

/** The button under a map, and how far there is still to go. */
export function WhereAmI({ where, to, name }: { where: Where; to: Point; name: string }) {
  const { on, fix, trouble } = where
  const left = fix && apart(fix.at, to)
  return (
    <div className="whereAmI">
      <button type="button" onClick={on ? where.stop : where.start} aria-pressed={on}>
        {on ? <LocateOff size={18} aria-hidden="true" /> : <LocateFixed size={18} aria-hidden="true" />}
        {on ? 'Stop showing where I am' : 'Show where I am'}
      </button>
      <p role="status">
        {trouble ??
          (left == null
            ? on
              ? 'Looking for you…'
              : ''
            : fix!.within > ROUGH && left < fix!.within + 1000
              ? `Your phone can only place you to within ${distance(fix!.within)} right now, so go by the map and the directions.`
              : left > 4000
              ? `You are about ${distance(left)} from here.`
              : left <= Math.max(12, Math.min(fix!.within, 30))
                ? `You are at ${name}, or within a few steps of it.`
                : `You are about ${distance(left)} from ${name}, in a straight line.`)}
      </p>
      {!on && !trouble && <p className="whereNote">Your location stays on your phone.</p>}
    </div>
  )
}
