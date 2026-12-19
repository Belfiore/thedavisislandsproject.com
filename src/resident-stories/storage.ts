// Server only. Object storage for photographs.
//
// Two buckets. The private one holds every original exactly as sent, and EXIF-free previews for
// the contributor and editors (reached only through short-lived signed links). The public one
// holds the optimized copies of photos in published stories, and nothing else: a photo is copied
// there when an editor publishes and deleted when the story is unpublished or withdrawn.
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { AwsClient } from 'aws4fetch'
import type { FixtureStore } from './fixture-repository'

export type Bucket = 'private' | 'public'

export interface ObjectStorage {
  /** A URL the browser can PUT the original to, directly, for a few minutes. */
  presignUpload(key: string, contentType: string, size: number): Promise<{ url: string; headers: Record<string, string> }>
  get(bucket: Bucket, key: string): Promise<Uint8Array | null>
  put(bucket: Bucket, key: string, body: Uint8Array, contentType: string): Promise<void>
  remove(bucket: Bucket, key: string): Promise<void>
  /** A short-lived link to a private object, for the owner's and editors' previews. */
  privateUrl(key: string, seconds?: number): Promise<string>
  /** Where a public object is served. */
  publicUrl(key: string): string
}

export class StorageError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message)
    this.name = 'StorageError'
  }
}

const safeKey = (key: string) => {
  if (!/^[a-z0-9][a-z0-9/_.-]{0,300}$/i.test(key) || key.includes('..')) throw new StorageError('Invalid storage key', 400)
  return key
}
const encodeKey = (key: string) => key.split('/').map(encodeURIComponent).join('/')

export class R2Storage implements ObjectStorage {
  private readonly aws: AwsClient
  private readonly endpoint: string
  private readonly buckets: Record<Bucket, string>
  private readonly base: string

  constructor(env: Record<string, string | undefined> = process.env) {
    this.aws = new AwsClient({
      accessKeyId: env.R2_ACCESS_KEY_ID!,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      service: 's3',
      region: 'auto',
    })
    this.endpoint = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
    this.buckets = { private: env.R2_PRIVATE_BUCKET!, public: env.R2_PUBLIC_BUCKET! }
    this.base = env.R2_PUBLIC_BASE_URL!.replace(/\/+$/, '')
  }

  private url(bucket: Bucket, key: string) {
    return `${this.endpoint}/${this.buckets[bucket]}/${encodeKey(safeKey(key))}`
  }

  async presignUpload(key: string, contentType: string) {
    const url = new URL(this.url('private', key))
    url.searchParams.set('X-Amz-Expires', '600')
    const signed = await this.aws.sign(url.toString(), {
      method: 'PUT',
      headers: { 'content-type': contentType },
      aws: { signQuery: true },
    })
    return { url: signed.url, headers: { 'content-type': contentType } }
  }

  async get(bucket: Bucket, key: string) {
    const res = await this.aws.fetch(this.url(bucket, key))
    if (res.status === 404) return null
    if (!res.ok) throw new StorageError('Photo storage did not answer (' + res.status + ')')
    return new Uint8Array(await res.arrayBuffer())
  }

  async put(bucket: Bucket, key: string, body: Uint8Array, contentType: string) {
    const res = await this.aws.fetch(this.url(bucket, key), {
      method: 'PUT',
      body: Buffer.from(body),
      headers: {
        'content-type': contentType,
        'cache-control': bucket === 'public' ? 'public, max-age=31536000, immutable' : 'private, no-store',
      },
    })
    if (!res.ok) throw new StorageError('Photo storage did not accept the file (' + res.status + ')')
  }

  async remove(bucket: Bucket, key: string) {
    const res = await this.aws.fetch(this.url(bucket, key), { method: 'DELETE' })
    if (!res.ok && res.status !== 404) throw new StorageError('Photo storage did not delete the file (' + res.status + ')')
  }

  async privateUrl(key: string, seconds = 900) {
    const url = new URL(this.url('private', key))
    url.searchParams.set('X-Amz-Expires', String(seconds))
    const signed = await this.aws.sign(url.toString(), { method: 'GET', aws: { signQuery: true } })
    return signed.url
  }

  publicUrl(key: string) {
    return `${this.base}/${encodeKey(key)}`
  }
}

/** The fixture's buckets: two folders on disk, served by a test-only route. */
export class FixtureStorage implements ObjectStorage {
  constructor(private readonly store: FixtureStore) {}

  private path(bucket: Bucket, key: string) {
    const root = join(this.store.root, 'objects', bucket)
    const p = normalize(join(root, safeKey(key)))
    if (!p.startsWith(root + '/')) throw new StorageError('Invalid storage key', 400)
    return p
  }

  async presignUpload(key: string, contentType: string, size: number) {
    const token = randomBytes(24).toString('base64url')
    await this.store.write((d) => {
      d.uploads = d.uploads.filter((u) => u.expires > Date.now())
      d.uploads.push({ token, key: safeKey(key), mime: contentType, size, expires: Date.now() + 600000 })
    })
    return { url: '/api/resident-stories/fixture-storage?upload=' + token, headers: { 'content-type': contentType } }
  }

  async get(bucket: Bucket, key: string) {
    const p = this.path(bucket, key)
    return existsSync(p) ? new Uint8Array(readFileSync(p)) : null
  }

  async put(bucket: Bucket, key: string, body: Uint8Array, _contentType?: string) {
    void _contentType
    const p = this.path(bucket, key)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, body)
  }

  async remove(bucket: Bucket, key: string) {
    rmSync(this.path(bucket, key), { force: true })
  }

  async privateUrl(key: string, seconds = 900) {
    const token = randomBytes(24).toString('base64url')
    await this.store.write((d) => {
      d.uploads = d.uploads.filter((u) => u.expires > Date.now())
      d.uploads.push({ token, key: safeKey(key), mime: 'read', size: 0, expires: Date.now() + seconds * 1000 })
    })
    return '/api/resident-stories/fixture-storage?read=' + token
  }

  publicUrl(key: string) {
    return '/api/resident-stories/fixture-storage/public/' + encodeKey(key)
  }
}

export const keys = {
  original: (storyId: string, mediaId: string, ext: string) => `originals/${storyId}/${mediaId}.${ext}`,
  privateDisplay: (storyId: string, mediaId: string) => `previews/${storyId}/${mediaId}.webp`,
  privateThumb: (storyId: string, mediaId: string) => `previews/${storyId}/${mediaId}-thumb.webp`,
  publicDisplay: (storyId: string, mediaId: string) => `stories/${storyId}/${mediaId}.webp`,
  publicThumb: (storyId: string, mediaId: string) => `stories/${storyId}/${mediaId}-thumb.webp`,
}
