'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const KEY = 'di_intro_seen'
const FADE_MS = 500
const MAX_WAIT_MS = 12000

function markSeen() {
  try {
    sessionStorage.setItem(KEY, '1')
  } catch {
    // Storage unavailable: the intro may replay next load, which is harmless.
  }
}

// Keep this in step with the inline script in intro-splash.tsx.
function shouldSkip() {
  const root = document.documentElement
  let seen = false
  try {
    seen = sessionStorage.getItem(KEY) === '1'
  } catch {}
  const reduced =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const phone = typeof matchMedia === 'function' && matchMedia('(max-width: 740px)').matches
  return seen || reduced || phone || navigator.webdriver === true || root.hasAttribute('data-intro-skip')
}

type Phase = 'playing' | 'leaving' | 'gone'

export function IntroSplashPlayer() {
  const [phase, setPhase] = useState<Phase>('playing')
  const ref = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const done = useRef(false)

  const dismiss = useCallback(() => {
    if (done.current) return
    done.current = true
    clearTimeout(timer.current)
    markSeen()
    setPhase('leaving')
  }, [])

  // Before paint, so a returning visitor, or one arriving by in-app navigation, gets no flash.
  useLayoutEffect(() => {
    if (shouldSkip()) {
      done.current = true
      setPhase('gone')
    }
  }, [])

  useEffect(() => {
    if (phase !== 'playing') return
    // Until the length is known, give up after the maximum wait.
    timer.current = setTimeout(dismiss, MAX_WAIT_MS)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismiss()
    window.addEventListener('keydown', onKey)
    // Autoplay can be refused (low power mode, strict settings): then go straight to the site.
    video.current?.play().catch(dismiss)
    return () => {
      window.removeEventListener('keydown', onKey)
      clearTimeout(timer.current)
    }
  }, [phase, dismiss])

  // Remove the overlay once its fade ends, with a timer in case the event never arrives.
  useEffect(() => {
    if (phase !== 'leaving') return
    const t = setTimeout(() => setPhase('gone'), FADE_MS + 150)
    return () => clearTimeout(t)
  }, [phase])

  if (phase === 'gone') return null
  return (
    <div
      ref={ref}
      className="introSplash"
      data-state={phase}
      role="dialog"
      aria-label="Introduction animation"
      onTransitionEnd={(e) => e.target === ref.current && phase === 'leaving' && setPhase('gone')}
    >
      <div className="introFrame">
        <div className="introStage">
          <video
            ref={video}
            className="introVideo"
            src="/media/intro.mp4"
            poster="/media/intro-poster.webp"
            autoPlay
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
            onEnded={dismiss}
            onError={dismiss}
            onLoadedMetadata={(e) => {
              // Allow the clip's length plus three seconds, and never more than twelve.
              const ms = Math.min((e.currentTarget.duration || 0) * 1000 + 3000, MAX_WAIT_MS)
              clearTimeout(timer.current)
              timer.current = setTimeout(dismiss, ms)
            }}
          />
        </div>
      </div>
      <button type="button" className="introSkip" onClick={dismiss} aria-keyshortcuts="Escape">
        Skip intro
      </button>
    </div>
  )
}
