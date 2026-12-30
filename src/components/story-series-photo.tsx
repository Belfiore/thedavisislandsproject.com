'use client'
// A rights-cleared After the Boom photograph reused on an Island Story. Shown from the
// repository address already published in that series; nothing is copied into Git.
import { ArrowUpRight } from 'lucide-react'
import { photo } from '@/content/interwar'
import { useLibraryPicture } from '@/components/viewer/library-picture'

/** What the link shows in place of a photograph that did not load. Its name says the same (WCAG 2.5.3). */
const missing = 'Photograph unavailable here. Open it at its archive.'

export function StorySeriesPhoto({ id }: { id: string }) {
  const item = photo(id)
  const picture = useLibraryPicture(item.src)
  return (
    <figure className="storyFigure" data-asset-id={id}>
      <div className="photo">
        <a href={item.page} aria-label={'View photograph · ' + item.title + (picture.failed ? ' · ' + missing : '')} target="_blank" rel="noreferrer">
          {picture.failed ? (
            <span className="seriesMissing">{missing}</span>
          ) : (
            <img
              // A picture can fail before the page's script runs, when no error handler is attached yet.
              ref={(node) => {
                if (node?.complete && node.naturalWidth === 0 && node.currentSrc) picture.refuse()
              }}
              src={picture.shown}
              alt={item.alt}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={picture.refuse}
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
