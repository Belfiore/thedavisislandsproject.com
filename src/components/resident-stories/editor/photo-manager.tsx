'use client'
// The photo panel. Files go straight from the browser to private storage through a short-lived
// address, then the server checks the bytes, strips EXIF and GPS, and makes the previews. Nothing
// here is public until an editor approves the story.
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Camera, ImagePlus, RefreshCw, Star, Trash2, TriangleAlert, Upload } from 'lucide-react'
import type { EditorPhoto } from '@/resident-stories/service'
import { api } from '../api'

export type DraftPhoto = EditorPhoto & { localKey?: string }
type Pending = { key: string; name: string; progress: number; error?: string; file: File; replacing?: string }

const ACCEPT = 'image/jpeg,image/png,image/webp'
const MAX_BYTES = 20 * 1024 * 1024
const MAX_PHOTOS = 24

function put(url: string, headers: Record<string, string>, file: File, onProgress: (n: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('The upload was refused (' + xhr.status + '). Please try again.')))
    xhr.onerror = () => reject(new Error('The upload stopped. Check your connection and try again.'))
    xhr.send(file)
  })
}

function precheck(file: File): string | null {
  if (/\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type))
    return 'iPhone HEIC photos cannot be used yet. On the iPhone, choose “Most Compatible” in Settings > Camera > Formats, or share the photo as a JPEG.'
  if (file.type && !ACCEPT.split(',').includes(file.type)) return 'Please choose a JPEG, PNG or WebP photo.'
  if (file.size > MAX_BYTES) return 'That photo is over 20 MB. Please choose a smaller copy.'
  if (file.size === 0) return 'That file is empty.'
  return null
}

type Props = {
  storyId: string
  photos: DraftPhoto[]
  enabled: boolean
  readOnly: boolean
  errors: Record<string, string>
  onChange: (photos: DraftPhoto[]) => void
  onAdded: (photo: DraftPhoto, replacing?: string) => void
  onRemoved: (id: string) => void
  onPlace: (id: string) => void
}

export function PhotoManager({ storyId, photos, enabled, readOnly, errors, onChange, onAdded, onRemoved, onPlace }: Props) {
  const [pending, setPending] = useState<Pending[]>([])
  const [over, setOver] = useState(false)
  const [notice, setNotice] = useState('')
  const pick = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const replacing = useRef<string | null>(null)

  const update = (key: string, patch: Partial<Pending>) => setPending((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)))

  async function upload(item: Pending) {
    const problem = precheck(item.file)
    if (problem) return update(item.key, { error: problem })
    update(item.key, { error: undefined, progress: 0 })
    const start = await api<{ mediaId: string; uploadUrl: string; headers: Record<string, string> }>(`/stories/${storyId}/photos`, 'POST', {
      fileName: item.file.name,
      mimeType: item.file.type,
      size: item.file.size,
    })
    if (!start.ok) return update(item.key, { error: start.error })
    try {
      await put(start.data.uploadUrl, start.data.headers, item.file, (n) => update(item.key, { progress: Math.min(n, 99) }))
    } catch (e) {
      await api(`/photos/${start.data.mediaId}`, 'DELETE')
      return update(item.key, { error: (e as Error).message })
    }
    const done = await api<{ photo: DraftPhoto }>(`/photos/${start.data.mediaId}`, 'POST')
    if (!done.ok) return update(item.key, { error: done.error })
    setPending((list) => list.filter((p) => p.key !== item.key))
    onAdded(done.data.photo, item.replacing)
    setNotice(item.replacing ? 'Photo replaced.' : 'Photo added. Please describe it below.')
  }

  function addFiles(files: FileList | File[] | null, replace?: string) {
    if (!files) return
    const room = MAX_PHOTOS - photos.length - pending.filter((p) => !p.error).length + (replace ? 1 : 0)
    const list = Array.from(files).slice(0, Math.max(0, room))
    if (list.length < Array.from(files).length) setNotice(`A story can have up to ${MAX_PHOTOS} photos.`)
    const items = list.map((file) => ({ key: crypto.randomUUID(), name: file.name, progress: 0, file, replacing: replace }))
    setPending((p) => [...p, ...items])
    // One at a time, so photos arrive in the order they were chosen and a phone's connection is not
    // split several ways.
    void items.reduce((done, i) => done.then(() => upload(i)), Promise.resolve())
  }

  const patch = (id: string, p: Partial<DraftPhoto>) => onChange(photos.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const move = (i: number, by: number) => {
    const next = [...photos]
    const [m] = next.splice(i, 1)
    next.splice(i + by, 0, m)
    onChange(next.map((p, n) => ({ ...p, sort_order: n })))
  }
  const makeCover = (id: string) => onChange(photos.map((p) => ({ ...p, is_cover: p.id === id })))

  async function remove(p: DraftPhoto, i: number) {
    if (!window.confirm(`Remove photo ${i + 1} from this story?`)) return
    const r = await api(`/photos/${p.id}`, 'DELETE')
    if (!r.ok && r.status !== 404) return setNotice(r.error)
    onRemoved(p.id)
    setNotice('Photo removed.')
  }

  if (!enabled)
    return (
      <p className="rsNote">
        Photo uploads are not switched on yet. You can still write, save and send your story, and add photos later.
      </p>
    )

  return (
    <div className="rsPhotoPanel">
      <p className="rsHint" aria-live="polite" role="status">{notice}</p>
      {!readOnly && (
        <div
          className="rsDrop"
          data-over={over}
          onDragOver={(e) => {
            e.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            addFiles(e.dataTransfer.files)
          }}
        >
          <ImagePlus size={26} aria-hidden />
          <span>Drag photos here, or</span>
          <div className="rsActions" style={{ justifyContent: 'center' }}>
            <button type="button" className="rsQuiet rsSmall" onClick={() => pick.current?.click()}>
              <Upload size={16} aria-hidden /> Choose photos
            </button>
            <button type="button" className="rsQuiet rsSmall rsCameraButton" onClick={() => camera.current?.click()}>
              <Camera size={16} aria-hidden /> Take a photo
            </button>
          </div>
          <small className="rsHint">JPEG, PNG or WebP, up to 20 MB each. Location and camera details are removed.</small>
          <input ref={pick} type="file" accept={ACCEPT} multiple hidden data-testid="photo-input" onChange={(e) => (addFiles(e.target.files), (e.target.value = ''))} />
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (addFiles(e.target.files), (e.target.value = ''))} />
          <input
            ref={replaceInput}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(e) => {
              addFiles(e.target.files, replacing.current ?? undefined)
              e.target.value = ''
            }}
          />
        </div>
      )}

      {pending.length > 0 && (
        <ul className="rsPhotos" aria-label="Uploading">
          {pending.map((p) => (
            <li key={p.key} className="rsPhotoItem">
              <span className="rsSmallText">{p.name}</span>
              {p.error ? (
                <>
                  <p className="rsFieldError" role="alert">
                    <TriangleAlert size={15} aria-hidden /> {p.error}
                  </p>
                  <div className="rsPhotoButtons">
                    {!precheck(p.file) && (
                      <button type="button" onClick={() => void upload(p)}>
                        <RefreshCw size={15} aria-hidden /> Try again
                      </button>
                    )}
                    <button type="button" onClick={() => setPending((l) => l.filter((x) => x.key !== p.key))}>
                      Dismiss
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <progress className="rsProgress" max={100} value={p.progress} aria-label={'Uploading ' + p.name} />
                  <span className="rsHint">{p.progress < 99 ? `Uploading ${p.progress}%` : 'Removing location details and making previews…'}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {photos.length > 0 && (
        <ol className="rsPhotos" aria-label="Photos in this story">
          {photos.map((p, i) => (
            <li key={p.id} className="rsPhotoItem" data-cover={p.is_cover} data-testid="photo-item">
              <div className="rsPhotoTop">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.thumb ? <img src={p.thumb} alt="" /> : <span className="rsThumbEmpty" />}
                <div>
                  <strong>Photo {i + 1}</strong>
                  {p.is_cover && <span className="rsCoverFlag"> · Cover photo</span>}
                </div>
              </div>
              {!readOnly && (
                <div className="rsPhotoButtons">
                  <button type="button" aria-label={`Move photo ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp size={15} />
                  </button>
                  <button type="button" aria-label={`Move photo ${i + 1} down`} disabled={i === photos.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown size={15} />
                  </button>
                  {!p.is_cover && (
                    <button type="button" onClick={() => makeCover(p.id)}>
                      <Star size={15} aria-hidden /> Make cover
                    </button>
                  )}
                  <button type="button" onClick={() => onPlace(p.id)}>Place in story</button>
                  <button
                    type="button"
                    onClick={() => {
                      replacing.current = p.id
                      replaceInput.current?.click()
                    }}
                  >
                    <RefreshCw size={15} aria-hidden /> Replace
                  </button>
                  <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => void remove(p, i)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
              <label className="rsField">
                Describe what is in the photo <span className="rsHint">(required, for people who cannot see it)</span>
                <input
                  value={p.alt_text}
                  maxLength={300}
                  readOnly={readOnly}
                  onChange={(e) => patch(p.id, { alt_text: e.target.value })}
                  aria-invalid={errors['photo-' + p.id] ? true : undefined}
                  placeholder="Two children on a seawall, with sailboats behind them"
                />
                {errors['photo-' + p.id] && <span className="rsFieldError">{errors['photo-' + p.id]}</span>}
              </label>
              <label className="rsField">
                Caption
                <input value={p.caption} maxLength={600} readOnly={readOnly} onChange={(e) => patch(p.id, { caption: e.target.value })} />
              </label>
              <div className="rsRow">
                <label className="rsField" style={{ flex: '1 1 120px' }}>
                  When was it taken?
                  <input value={p.photo_date} maxLength={60} readOnly={readOnly} placeholder="About 1965" onChange={(e) => patch(p.id, { photo_date: e.target.value })} />
                </label>
                <label className="rsField" style={{ flex: '1 1 160px' }}>
                  Who took it?
                  <input value={p.attribution} maxLength={200} readOnly={readOnly} placeholder="My father" onChange={(e) => patch(p.id, { attribution: e.target.value })} />
                </label>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
