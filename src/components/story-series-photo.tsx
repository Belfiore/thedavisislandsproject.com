'use client'
// A rights-cleared After the Boom photograph reused on an Island Story. Shown from the
// repository address already published in that series; nothing is copied into Git.
import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { photo } from '@/content/interwar'

export function StorySeriesPhoto({ id }: { id: string }) {
  const item = photo(id)
  const [failed, setFailed] = useState(false)
  return (
    <figure className="storyFigure" data-asset-id={id}>
      <div className="photo">
        <a href={item.page} aria-label={'View photograph · ' + item.title} target="_blank" rel="noreferrer">
          {failed ? (
            <span className="seriesMissing">Photograph unavailable here. Open it at its archive.</span>
          ) : (
            <img
              src={item.src}
              alt={item.alt}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
            />
          )}
        </a>
      </div>
      <figcaption>
        {item.title} · {item.date}
        <br />
        <a href={item.page} target="_blank" rel="noreferrer">
          {item.credit} <ArrowUpRight size={12} />
        </a>
      </figcaption>
    </figure>
  )
}
