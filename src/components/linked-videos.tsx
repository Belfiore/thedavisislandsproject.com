import { ArrowUpRight } from 'lucide-react'
import { videosFor, videosForPlace, type VideoGroup } from '@/content/linked-videos'
import { LinkedVideoPlayer } from './linked-video-player'
import './linked-videos.css'

/**
 * Linked footage for one place, event, story or the storm page. YouTube clips can play in
 * the page after a click; every clip also has a watch link. Nothing is copied into the repo.
 */
export function LinkedVideos({
  slug,
  landmark,
  group,
  embed = false,
  compact = false,
}: {
  slug?: string
  landmark?: string
  group?: VideoGroup
  /** Offer the first YouTube player. Other clips stay as watch links. */
  embed?: boolean
  compact?: boolean
}) {
  const record = group ?? (slug ? videosForPlace(slug, landmark) : videosFor(landmark))
  if (!record) return null
  const featured = embed ? record.videos.find((v) => v.youtubeId) : undefined
  return (
    <section
      className={'linkedVideos' + (compact ? ' compact' : '')}
      aria-labelledby={'videos-' + (slug ?? record.videos[0]?.id ?? 'group')}
      data-linked-videos={slug ?? 'group'}
    >
      <h3 id={'videos-' + (slug ?? record.videos[0]?.id ?? 'group')}>{record.heading}</h3>
      <p className="linkedVideosLead">{record.lead}</p>
      {featured?.youtubeId && <LinkedVideoPlayer youtubeId={featured.youtubeId} title={featured.title} />}
      <ul>
        {record.videos.map((video) => (
          <li key={video.id} data-video-id={video.id}>
            <a href={video.href} target="_blank" rel="noreferrer">
              {video.title} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <small>
              {[video.host, video.date].filter(Boolean).join(' · ')}
              {video.note ? ' · ' + video.note : ''}
            </small>
          </li>
        ))}
      </ul>
      {record.also?.map((link) => (
        <a key={link.href} className="textlink" href={link.href} target="_blank" rel="noreferrer">
          {link.label} ↗
        </a>
      ))}
    </section>
  )
}
