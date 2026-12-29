'use client'
// A film's poster on the island timeline. The page loads nothing from the film's host until the
// reader plays it. The poster is a link to the film, so it works without scripts and with a modifier
// key; a plain click on a film that can play here puts the player in the poster's place, in a box of
// the same size, so nothing on the page moves.
import { useEffect, useRef, useState } from 'react'
import { Play } from 'lucide-react'

export function VideoPoster({
  youtubeId,
  href,
  title,
  still,
}: {
  youtubeId: string | null
  href: string
  title: string
  still: { src: string; width: number; height: number } | null
}) {
  const [playing, setPlaying] = useState(false)
  const player = useRef<HTMLIFrameElement>(null)
  // The link that had focus has gone; the player takes it.
  useEffect(() => {
    if (playing) player.current?.focus()
  }, [playing])
  if (playing && youtubeId)
    return (
      <div className="tmPoster">
        <iframe
          ref={player}
          src={'https://www.youtube-nocookie.com/embed/' + youtubeId + '?autoplay=1'}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    )
  return (
    <a
      className="tmPoster"
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => {
        if (!youtubeId || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        setPlaying(true)
      }}
    >
      {/* Named by what it shows: the button's words, then the film's title. Over a still, the title
          is in the caption under it, so here it is only read out. */}
      <span className="tmPosterPlay">
        <Play size={18} fill="currentColor" aria-hidden />
        {youtubeId ? 'Play video' : 'Watch at its site'}
      </span>
      <span className="srOnly">: </span>
      <span className={still ? 'srOnly' : 'tmPosterTitle'}>{title}</span>
      {still && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={still.src}
          alt=""
          width={still.width}
          height={still.height}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      )}
    </a>
  )
}
