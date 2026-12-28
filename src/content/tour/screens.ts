// One screen at a time, each with an address of its own: /tour, /tour#mirasol, /tour#walk-mirasol,
// /tour#finish. An old address, /tour#stop-7, still opens the place that it named.
import { isStop, stopOf, wasStop, type Mode, type Spot, type StopSlug } from './index'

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

/** The mode a screen needs: four stops are only on the cart loop. */
export function modeFor(screen: Screen, mode: Mode): Mode {
  const stop = screen.at === 'stop' ? screen.stop : screen.at === 'walk' && screen.to !== 'start' ? screen.to : null
  return stop && stopOf(stop).route === 'cart' ? 'cart' : mode
}
export const same = (a: Screen, b: Screen) => addressOf(a) === addressOf(b)
