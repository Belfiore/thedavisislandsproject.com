'use client'
// The spoken guide. One voice for the whole tour, so that it goes on while the page is scrolled and
// falls silent when the screen changes. It plays a recorded file where there is one
// (public/tour/audio, see scripts/compile-tour.ts) and otherwise has the browser read the words,
// sentence by sentence: a longer piece is cut off after about fifteen seconds on some phones.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { pickEnglishVoice, SPEEDS, splitSentences, totalChars, type Speed } from './speech'

export type Clip = { id: string; title: string; words: readonly string[]; file?: string }
type State = { id: string | null; playing: boolean; done: number; trouble: boolean }
export type Voice = State & {
  /** False once the browser is known to have no voice. */
  able: boolean
  speed: Speed
  toggle: (clip: Clip) => void
  restart: (clip: Clip) => void
  hush: () => void
  setSpeed: (speed: Speed) => void
}

const REST = 850
const silent: State = { id: null, playing: false, done: 0, trouble: false }

export function useVoice(): Voice {
  const [state, setState] = useState<State>(silent),
    [speed, setPace] = useState<Speed>(1),
    [able, setAble] = useState(true)
  // What is being said, outside React: the browser's callbacks come late, and each checks its turn.
  const it = useRef({ turn: 0, clip: null as Clip | null, at: 0, speed: 1 as Speed, timer: 0, file: null as HTMLAudioElement | null, awake: null as { release: () => Promise<void> } | null })

  useEffect(() => {
    if (!('speechSynthesis' in window)) return setAble(false)
    // Asking once has the browser load its list of voices.
    window.speechSynthesis.getVoices()
  }, [])

  const quiet = useCallback(() => {
    const now = it.current
    now.turn++
    window.clearTimeout(now.timer)
    now.file?.pause()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    now.awake?.release().catch(() => {})
    now.awake = null
  }, [])

  const speak = useCallback(
    (clip: Clip, from: number) => {
      quiet()
      const now = it.current,
        turn = now.turn
      now.clip = clip
      setState({ id: clip.id, playing: true, done: 0, trouble: false })
      // Most phones stop a voice when the screen locks, so the screen is asked to stay on.
      const lock = (navigator as Navigator & { wakeLock?: { request: (what: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
      lock?.request('screen').then(
        (held) => (turn === now.turn ? (now.awake = held) : void held.release().catch(() => {})),
        () => {},
      )
      const finish = () => {
        quiet()
        now.at = 0
        setState({ id: clip.id, playing: false, done: 1, trouble: false })
      }
      const fail = () => {
        quiet()
        setState({ id: clip.id, playing: false, done: 0, trouble: true })
      }
      if (clip.file) {
        const file = now.file?.dataset.clip === clip.id ? now.file : new Audio(clip.file)
        file.dataset.clip = clip.id
        now.file = file
        file.playbackRate = now.speed
        if (from === 0) file.currentTime = 0
        file.ontimeupdate = () => turn === now.turn && setState((s) => ({ ...s, done: file.duration ? file.currentTime / file.duration : 0 }))
        file.onended = () => turn === now.turn && finish()
        file.onerror = () => turn === now.turn && fail()
        now.at = 1
        file.play().catch(() => turn === now.turn && fail())
        return
      }
      const parts = clip.words.flatMap((words) => splitSentences(words).map((text, i, all) => ({ text, rest: i === all.length - 1 }))),
        total = totalChars(parts.map((p) => p.text)),
        synth = window.speechSynthesis
      const say = (i: number, before: number) => {
        if (turn !== now.turn) return
        if (i >= parts.length) return finish()
        now.at = i
        setState((s) => ({ ...s, done: before / total }))
        const one = new SpeechSynthesisUtterance(parts[i].text),
          voice = pickEnglishVoice(synth.getVoices())
        one.lang = voice?.lang || 'en-US'
        one.rate = now.speed
        if (voice) one.voice = voice
        one.onend = () => {
          if (turn !== now.turn) return
          const next = () => say(i + 1, before + parts[i].text.length + 1)
          // A rest at the end of a paragraph, to look up.
          if (parts[i].rest && i + 1 < parts.length) now.timer = window.setTimeout(next, REST)
          else next()
        }
        one.onerror = () => turn === now.turn && fail()
        synth.speak(one)
      }
      say(from, parts.slice(0, from).reduce((n, p) => n + p.text.length + 1, 0))
    },
    [quiet],
  )

  const toggle = useCallback(
    (clip: Clip) => {
      const now = it.current,
        same = now.clip?.id === clip.id
      if (same && state.playing) {
        // Kept by the sentence: a paused voice does not come back on every phone.
        quiet()
        setState((s) => ({ ...s, playing: false }))
      } else speak(clip, same ? now.at : 0)
    },
    [quiet, speak, state.playing],
  )
  const restart = useCallback((clip: Clip) => speak(clip, 0), [speak])
  const hush = useCallback(() => {
    quiet()
    it.current.clip = null
    it.current.at = 0
    setState(silent)
  }, [quiet])
  const setSpeed = useCallback(
    (next: Speed) => {
      const now = it.current
      now.speed = next
      setPace(next)
      if (!now.clip || !state.playing) return
      if (now.clip.file && now.file) now.file.playbackRate = next
      else speak(now.clip, now.at)
    },
    [speak, state.playing],
  )
  useEffect(() => quiet, [quiet])
  return { ...state, able, speed, toggle, restart, hush, setSpeed }
}

const seconds = (clip: Clip) => clip.words.join(' ').split(/\s+/).length / 2.45 + ((clip.words.length - 1) * REST) / 1000
/** "40 sec", "1½ min". */
function long(n: number) {
  if (n < 55) return `${Math.max(10, Math.round(n / 5) * 5)} sec`
  const halves = Math.round(n / 30)
  return `${Math.floor(halves / 2) || ''}${halves % 2 ? '½' : ''} min`
}

export const clipTime = (clip: Clip, speed: Speed = 1) => long(seconds(clip) / speed)

/** The clip's controls: one button to hear it, and the rest once it has begun. */
export function Listen({ voice, clip, what }: { voice: Voice; clip: Clip; what: string }) {
  const mine = voice.id === clip.id,
    playing = mine && voice.playing
  if (!voice.able && !clip.file) return null
  return (
    <div className={'listen' + (mine ? ' begun' : '')}>
      <div className="listenRow">
        <button type="button" className="listenPlay" onClick={() => voice.toggle(clip)}>
          <span className="listenDisc" aria-hidden="true">
            {playing ? <Pause size={19} /> : <Play size={19} />}
          </span>
          {playing ? 'Pause' : mine && voice.done > 0 && voice.done < 1 ? 'Go on' : what}
          <small>{long(seconds(clip) / voice.speed)}</small>
        </button>
        {mine && (
          <>
            <button type="button" className="listenMore" onClick={() => voice.restart(clip)} aria-label="Start again">
              <RotateCcw size={18} aria-hidden="true" />
            </button>
            <button type="button" className="listenMore" onClick={() => voice.setSpeed(SPEEDS[(SPEEDS.indexOf(voice.speed) + 1) % SPEEDS.length])} aria-label={`${voice.speed}× speed. Change it`}>
              {voice.speed}×
            </button>
          </>
        )}
      </div>
      {mine && (
        <span className="listenLine" aria-hidden="true">
          <i style={{ width: `${Math.round(voice.done * 100)}%` }} />
        </span>
      )}
      {mine && voice.trouble && <p className="listenNote">The voice could not start on this phone. Everything it says is also written on this page.</p>}
      {mine && voice.playing && <p className="listenNote">Keep this page open. The voice stops if the phone locks.</p>}
    </div>
  )
}
