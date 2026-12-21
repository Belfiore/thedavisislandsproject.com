'use client'
import { useState } from 'react'

/** Loads the YouTube player only after the visitor asks, so the rest of the page stays light. */
export function LinkedVideoPlayer({ youtubeId, title }: { youtubeId: string; title: string }) {
  const [play, setPlay] = useState(false)
  if (!play) {
    return (
      <div className="linkedVideosPlayer">
        <button type="button" className="linkedVideosPlay" onClick={() => setPlay(true)}>
          <span className="linkedVideosPlayIcon" aria-hidden="true" />
          Play {title}
        </button>
      </div>
    )
  }
  return (
    <div className="linkedVideosPlayer">
      <iframe
        src={'https://www.youtube-nocookie.com/embed/' + youtubeId + '?autoplay=1'}
        title={title}
        width={640}
        height={360}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  )
}
