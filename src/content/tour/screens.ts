// One screen at a time, each with an address of its own: /tour, /tour#mirasol, /tour#walk-mirasol,
// /tour#finish. An old address, /tour#stop-7, still opens the place that it named.
import { isStop, stopOf, wasStop, type Mode, type Route, type Spot, type StopSlug } from './index'

export type Screen = { at: 'overview' } | { at: 'stop'; stop: StopSlug } | { at: 'walk'; to: Spot } | { at: 'finish' }

export const addressOf = (screen: Screen) =>
  screen.at === 'overview' ? '' : screen.at === 'finish' ? '#finish' : screen.at === 'stop' ? '#' + screen.stop : screen.to === 'start' ? '#walk-back' : '#walk-' + screen.to

export function screenAt(hash: string): Screen {
  const name = hash.replace(/^#/, '')
  if (name === 'finish') return { at: 'finish' }
  if (name === 'walk-back') return { at: 'walk', to: 'start' }
  const old = /^stop-(\d+)$/.exec(name)
  if (old) {
    const stop = wasStop(+old[1])
    return stop ? { at: 'stop', stop } : { at: 'overview' }
  }
  if (isStop(name)) return { at: 'stop', stop: name }
  const to = /^walk-(.+)$/.exec(name)?.[1]
  return to && isStop(to) ? { at: 'walk', to } : { at: 'overview' }
}

/** The stop, or the parking lot, that a screen is about. The overview and the finish are about none. */
export const spotOf = (screen: Screen): Spot | null => (screen.at === 'stop' ? screen.stop : screen.at === 'walk' ? screen.to : null)
export const onRoute = (route: Route, screen: Screen) => {
  const spot = spotOf(screen)
  return spot === null || spot === 'start' || route.stops.includes(spot)
}

/** The mode a screen needs: four stops are only on the cart loop. */
export function modeFor(screen: Screen, mode: Mode): Mode {
  const spot = spotOf(screen)
  return spot && spot !== 'start' && stopOf(spot).route === 'cart' ? 'cart' : mode
}
