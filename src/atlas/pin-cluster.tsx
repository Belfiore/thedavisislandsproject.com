'use client'
import { useEffect, useState } from 'react'
import { phoneQuery } from './phone'

type Pin = {
  el: HTMLElement
  x: number
  y: number
  id: string
  name: string
  kind: 'landmark' | 'event' | 'place' | 'house'
}

type Cluster = { x: number; y: number; pins: Pin[] }

const RADIUS = 36

function pinId(el: HTMLElement) {
  return el.dataset.lmPin ?? el.dataset.eventPin ?? el.dataset.placeDot ?? el.dataset.house ?? ''
}

function pinKind(el: HTMLElement): Pin['kind'] {
  if (el.dataset.eventPin) return 'event'
  if (el.dataset.placeDot) return 'place'
  if (el.dataset.house) return 'house'
  return 'landmark'
}

function pinName(el: HTMLElement) {
  return el.getAttribute('aria-label')?.split(',')[0]?.split('.')[0]?.trim() || pinId(el)
}

function pinPoint(el: HTMLElement, stage: DOMRect): [number, number] | null {
  if (el.hidden) return null
  // Clustered pins stay hidden until they separate; keep them in the group from their last place.
  if (el.style.visibility === 'hidden' && el.dataset.clusterHide !== '1') return null
  const box = el.getBoundingClientRect()
  if (box.width < 2 || box.height < 2) return null
  return [box.left + box.width / 2 - stage.left, box.top + box.height / 2 - stage.top]
}

function group(pins: Pin[]): Cluster[] {
  const used = new Set<number>()
  const clusters: Cluster[] = []
  for (let i = 0; i < pins.length; i++) {
    if (used.has(i)) continue
    const members = [pins[i]]
    used.add(i)
    for (let j = i + 1; j < pins.length; j++) {
      if (used.has(j)) continue
      if (members.some((p) => Math.hypot(p.x - pins[j].x, p.y - pins[j].y) < RADIUS)) {
        members.push(pins[j])
        used.add(j)
      }
    }
    const x = members.reduce((s, p) => s + p.x, 0) / members.length
    const y = members.reduce((s, p) => s + p.y, 0) / members.length
    clusters.push({ x, y, pins: members })
  }
  return clusters
}

/**
 * On a phone, pins that sit on top of each other become one numbered cluster. A tap opens a short
 * list of the places in it. Desktop leaves every pin as it is.
 */
export function PinClusters({
  stage,
  shut,
  onList,
  onOpen,
}: {
  stage: HTMLElement | null
  /** A sheet of the phone's bar is open, which stands where the list would. */
  shut: boolean
  /** The list is opening, so a sheet has to go. */
  onList: () => void
  onOpen: (kind: Pin['kind'], id: string) => void
}) {
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [open, setOpen] = useState<Cluster | null>(null)
  if (shut && open) setOpen(null)

  useEffect(() => {
    if (!stage) return
    const mq = window.matchMedia(phoneQuery)
    let timer = 0
    let stopped = false

    const clear = () => {
      for (const el of stage.querySelectorAll<HTMLElement>('[data-clustered]')) {
        delete el.dataset.clustered
        el.style.pointerEvents = ''
        if (el.dataset.clusterHide === '1') {
          el.style.visibility = ''
          delete el.dataset.clusterHide
        }
      }
    }

    const tick = () => {
      if (stopped) return
      if (!mq.matches) {
        clear()
        setClusters((c) => (c.length ? [] : c))
        return
      }
      timer = window.setTimeout(tick, 120)
      const box = stage.getBoundingClientRect()
      const pins: Pin[] = []
      for (const el of stage.querySelectorAll<HTMLElement>('[data-lm-pin], [data-event-pin], [data-place-dot], [data-house]')) {
        if (el.classList.contains('storyPin')) continue
        const at = pinPoint(el, box)
        if (!at) {
          if (el.dataset.clustered) {
            delete el.dataset.clustered
            el.style.pointerEvents = ''
          }
          continue
        }
        pins.push({ el, x: at[0], y: at[1], id: pinId(el), name: pinName(el), kind: pinKind(el) })
      }
      const next = group(pins).filter((c) => c.pins.length > 1)
      const clustered = new Set(next.flatMap((c) => c.pins.map((p) => p.el)))
      for (const pin of pins) {
        if (clustered.has(pin.el)) {
          pin.el.dataset.clustered = '1'
          pin.el.dataset.clusterHide = '1'
          pin.el.style.visibility = 'hidden'
          pin.el.style.pointerEvents = 'none'
        } else if (pin.el.dataset.clustered) {
          delete pin.el.dataset.clustered
          delete pin.el.dataset.clusterHide
          pin.el.style.pointerEvents = ''
        }
      }
      setClusters((prev) => {
        const same =
          prev.length === next.length &&
          prev.every((c, i) => c.pins.length === next[i].pins.length && Math.abs(c.x - next[i].x) < 1 && Math.abs(c.y - next[i].y) < 1)
        return same ? prev : next
      })
    }

    const start = () => {
      window.clearTimeout(timer)
      if (mq.matches) tick()
      else {
        clear()
        setClusters((c) => (c.length ? [] : c))
      }
    }
    start()
    mq.addEventListener('change', start)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      mq.removeEventListener('change', start)
      clear()
    }
  }, [stage])

  if (!clusters.length && !open) return null
  return (
    <>
      {clusters.map((cluster, i) => (
        <button
          key={cluster.pins.map((p) => p.id).join('|') || i}
          type="button"
          className="pinCluster"
          style={{ transform: `translate3d(${cluster.x}px, ${cluster.y}px, 0)` }}
          aria-label={`${cluster.pins.length} nearby pins`}
          onClick={() => {
            setOpen(cluster)
            onList()
          }}
        >
          {cluster.pins.length}
        </button>
      ))}
      {open && (
        <div className="pinClusterList" role="dialog" aria-label="Nearby pins">
          <div className="pinClusterHead">
            <b>{open.pins.length} nearby pins</b>
            <button type="button" onClick={() => setOpen(null)} aria-label="Close the list">
              Close
            </button>
          </div>
          <ul>
            {open.pins.map((pin) => (
              <li key={pin.kind + pin.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(null)
                    onOpen(pin.kind, pin.id)
                  }}
                >
                  {pin.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
