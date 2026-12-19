// The story body, drawn from the stored JSON with React elements only. No HTML string from a
// contributor is ever parsed: text is text, and the only attributes come from this file.
// Shared by the public page and the editor's preview, so the preview is exactly what is published.
import type { ReactNode } from 'react'
import type { Block, InlineNode, PublicPhoto, StoryDoc } from '@/resident-stories/types'

function Inline({ nodes }: { nodes?: InlineNode[] }) {
  return (
    <>
      {(nodes ?? []).map((n, i) => {
        if (n.type === 'hardBreak') return <br key={i} />
        let out: ReactNode = n.text
        for (const m of n.marks ?? []) {
          if (m.type === 'bold') out = <strong>{out}</strong>
          else if (m.type === 'italic') out = <em>{out}</em>
          else if (m.type === 'link')
            out = (
              <a href={m.attrs.href} rel="nofollow ugc noopener noreferrer" target="_blank">
                {out}
              </a>
            )
        }
        return <span key={i}>{out}</span>
      })}
    </>
  )
}

export type PhotoRenderer = (photo: PublicPhoto) => ReactNode

function BlockView({ block, photos, renderPhoto }: { block: Block; photos: Map<string, PublicPhoto>; renderPhoto: PhotoRenderer }) {
  switch (block.type) {
    case 'paragraph':
      return block.content?.length ? <p><Inline nodes={block.content} /></p> : null
    case 'heading':
      return block.attrs.level === 3 ? <h3><Inline nodes={block.content} /></h3> : <h2><Inline nodes={block.content} /></h2>
    case 'blockquote':
      return (
        <blockquote>
          {block.content.map((p, i) => (
            <p key={i}><Inline nodes={p.content} /></p>
          ))}
        </blockquote>
      )
    case 'bulletList':
    case 'orderedList': {
      const items = block.content.map((item, i) => (
        <li key={i}>
          {item.content.map((p, j) => (
            <Inline key={j} nodes={p.content} />
          ))}
        </li>
      ))
      return block.type === 'bulletList' ? <ul>{items}</ul> : <ol start={block.attrs?.start}>{items}</ol>
    }
    case 'residentPhoto': {
      const photo = photos.get(block.attrs.mediaId)
      return photo ? <>{renderPhoto(photo)}</> : null
    }
  }
}

export function StoryBody({ doc, photos, renderPhoto }: { doc: StoryDoc; photos: PublicPhoto[]; renderPhoto: PhotoRenderer }) {
  const byId = new Map(photos.map((p) => [p.id, p]))
  return (
    <div className="rsBody">
      {doc.content.map((b, i) => (
        <BlockView key={i} block={b} photos={byId} renderPhoto={renderPhoto} />
      ))}
    </div>
  )
}

export function PhotoCredit({ photo }: { photo: PublicPhoto }) {
  const parts = [photo.caption, photo.photoDate, photo.attribution ? 'Photo: ' + photo.attribution : ''].filter(Boolean)
  if (!parts.length) return null
  return (
    <figcaption>
      {parts.map((p, i) => (
        <span key={i}>{p}</span>
      ))}
    </figcaption>
  )
}
