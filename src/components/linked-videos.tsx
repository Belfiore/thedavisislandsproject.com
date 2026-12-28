import { ArrowUpRight } from 'lucide-react'
import { leadOf, videoGroupsFor, videoGroupsForPlace, type VideoGroup } from '@/content/linked-videos'
import { LinkedVideoPlayer } from './linked-video-player'
import './linked-videos.css'

function VideoSection({
  record,
  slug,
  embed,
  compact,
}: {
  record: VideoGroup
  slug?: string
  embed: boolean
  compact: boolean
}) {
  const featured = embed ? record.videos.find((v) => v.youtubeId) : undefined
  const headingId = 'videos-' + (slug ?? record.videos[0]?.id ?? 'group') + '-' + record.videos[0]?.id
  return (
    <section
      className={'linkedVideos' + (compact ? ' compact' : '')}
      aria-labelledby={headingId}
      data-video-group={record.videos[0]?.id}
    >
      <h3 id={headingId}>{record.heading}</h3>
      <p className="linkedVideosLead">{leadOf(record, slug)}</p>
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
  const groups = group ? [group] : slug ? videoGroupsForPlace(slug, landmark) : videoGroupsFor(landmark)
  if (!groups.length) return null
  return (
    <div className="linkedVideosGroup" data-linked-videos={slug ?? 'group'}>
      {groups.map((record) => (
        <VideoSection
          key={record.heading}
          record={record}
          slug={slug}
          embed={embed}
          compact={compact}
        />
      ))}
    </div>
  )
}
