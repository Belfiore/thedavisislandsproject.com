'use client'
import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { pickEnglishVoice, SPEEDS, splitSentences, spokenChars, totalChars, type Speed } from './speech'

type Props = {
  stop: number
  script: string
  active: boolean
  onPlay: () => void
  onStop: () => void
}

export function AudioPlayer({ stop, script, active, onPlay, onStop }: Props) {
  const sentences = splitSentences(script)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<Speed>(1)
  const [progress, setProgress] = useState(0)
  const [supported, setSupported] = useState(true)
  const [failed, setFailed] = useState(false)
  const index = useRef(0)
  const speedRef = useRef<Speed>(1)
  const keepAlive = useRef<number>(0)
  const gen = useRef(0)

  useEffect(() => {
    const ok = typeof window !== 'undefined' && 'speechSynthesis' in window
    setSupported(ok)
    if (!ok) return
    const load = () => window.speechSynthesis.getVoices()
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])

  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  function halt() {
    gen.current += 1
    window.clearInterval(keepAlive.current)
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    setPlaying(false)
  }

  useEffect(() => {
    if (!active) {
      halt()
      setProgress(0)
      index.current = 0
    }
    return () => {
      if (active) halt()
    }
    // halt closes over refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, stop])

  function speakFrom(start: number) {
    if (!('speechSynthesis' in window)) return
    const synth = window.speechSynthesis
    const token = ++gen.current
    const voices = synth.getVoices()
    const voice = pickEnglishVoice(voices)
    const total = totalChars(sentences)

    const speakOne = (i: number) => {
      if (token !== gen.current) return
      if (i >= sentences.length) {
        window.clearInterval(keepAlive.current)
        setPlaying(false)
        setProgress(1)
        onStop()
        return
      }
      index.current = i
      const utter = new SpeechSynthesisUtterance(sentences[i])
      utter.lang = voice?.lang || 'en-US'
      utter.rate = speedRef.current
      if (voice) utter.voice = voice
      utter.onboundary = (e) => {
        if (token !== gen.current) return
        setProgress(Math.min(1, spokenChars(sentences, i, e.charIndex) / total))
      }
      utter.onend = () => {
        if (token !== gen.current) return
        setProgress(Math.min(1, spokenChars(sentences, i + 1) / total))
        speakOne(i + 1)
      }
      utter.onerror = () => {
        if (token !== gen.current) return
        window.clearInterval(keepAlive.current)
        setPlaying(false)
        setFailed(true)
      }
      synth.speak(utter)
    }

    window.clearInterval(keepAlive.current)
    // Chrome sometimes stalls speech after a few seconds unless resume is nudged.
    keepAlive.current = window.setInterval(() => {
      if (synth.speaking && !synth.paused) synth.resume()
    }, 8000)

    setFailed(false)
    setPlaying(true)
    speakOne(start)
  }

  function play() {
    if (!supported) return
    onPlay()
    const synth = window.speechSynthesis
    if (synth.paused) {
      synth.resume()
      setPlaying(true)
      return
    }
    synth.cancel()
    const start = progress >= 1 ? 0 : index.current
    if (progress >= 1) {
      setProgress(0)
      index.current = 0
    }
    speakFrom(start)
  }

  function pause() {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.pause()
    setPlaying(false)
  }

  function restart() {
    if (!supported) return
    onPlay()
    window.speechSynthesis.cancel()
    index.current = 0
    setProgress(0)
    speakFrom(0)
  }

  const pct = Math.round(progress * 100)

  return (
    <section className="tourAudio" aria-labelledby={'audio-' + stop}>
      <div className="tourAudioHead">
        <h3 id={'audio-' + stop}>Play audio</h3>
        <p>Spoken guide for this stop. About one to two minutes.</p>
      </div>
      {!supported && <p className="tourAudioNote">This browser cannot speak the guide. Open the transcript below.</p>}
      {failed && (
        <p className="tourAudioNote">
          The spoken guide could not start on this device. Open the transcript below.
        </p>
      )}
      <div className="tourAudioControls">
        <button
          type="button"
          className="tourPlay"
          onClick={playing ? pause : play}
          disabled={!supported}
          aria-pressed={playing}
        >
          {playing ? <Pause size={22} aria-hidden /> : <Play size={22} aria-hidden />}
          {playing ? 'Pause' : 'Play audio'}
        </button>
        <button type="button" className="tourRestart" onClick={restart} disabled={!supported}>
          <RotateCcw size={20} aria-hidden />
          Restart
        </button>
        <div className="tourSpeeds" role="group" aria-label="Playback speed">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={speed === s}
              className={speed === s ? 'on' : undefined}
              onClick={() => {
                setSpeed(s)
                speedRef.current = s
                if (playing) {
                  window.speechSynthesis.cancel()
                  speakFrom(index.current)
                }
              }}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
      <div className="tourMeter" aria-hidden={false}>
        <div className="tourMeterBar" style={{ width: pct + '%' }} />
        <span className="tourMeterLabel">{pct}% played</span>
      </div>
      <details className="tourTranscript">
        <summary>Read audio transcript</summary>
        <p>{script}</p>
      </details>
    </section>
  )
}
