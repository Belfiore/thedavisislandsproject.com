// Checks for a photograph before and after it reaches storage. The browser's file type and name are
// only hints: the server decides by the file's first bytes (its "magic number") and its size.

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
export const MIN_UPLOAD_BYTES = 100
export const MAX_PHOTOS_PER_STORY = 24
export const MAX_PIXELS = 80_000_000
export const MIN_SIDE = 200

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type AcceptedType = (typeof ACCEPTED_TYPES)[number]
export const EXTENSION: Record<AcceptedType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export class UploadError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message)
    this.name = 'UploadError'
  }
}

const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v)
const ascii = (b: Uint8Array, at: number, len: number) => String.fromCharCode(...b.slice(at, at + len))

/** The real type of a file, from its first bytes. Null for anything we do not accept. */
export function sniffImageType(bytes: Uint8Array): AcceptedType | null {
  if (bytes.length < 12) return null
  if (starts(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp'
  return null
}

/** iPhone photos can arrive as HEIC. We say so plainly instead of a generic error. */
export function looksLikeHeic(bytes: Uint8Array) {
  return bytes.length >= 12 && ascii(bytes, 4, 4) === 'ftyp' && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(ascii(bytes, 8, 4))
}

/** What the browser says before it sends the file. */
export function checkUploadRequest(input: { fileName?: unknown; mimeType?: unknown; size?: unknown }) {
  const size = Number(input.size)
  if (!Number.isInteger(size) || size < MIN_UPLOAD_BYTES)
    throw new UploadError('That file looks empty. Try choosing it again.')
  if (size > MAX_UPLOAD_BYTES)
    throw new UploadError('That photo is larger than 20 MB. Try a smaller copy, or a phone screenshot of it.', 413)
  const type = typeof input.mimeType === 'string' ? input.mimeType.toLowerCase() : ''
  if (type === 'image/heic' || type === 'image/heif')
    throw new UploadError('This photo is in the iPhone HEIC format. Choose it again from Photos so your phone sends a JPEG, or export it as JPEG first.', 415)
  if (!(ACCEPTED_TYPES as readonly string[]).includes(type))
    throw new UploadError('Please choose a JPEG, PNG or WebP photograph.', 415)
  const name = typeof input.fileName === 'string' ? input.fileName.slice(0, 200) : ''
  return { size, mimeType: type as AcceptedType, fileName: name.replace(/[^\w .()-]/g, '_') }
}

/** What actually arrived. Run on the stored original before any processing. */
export function checkUploadedBytes(bytes: Uint8Array, declared?: string): AcceptedType {
  if (bytes.length < MIN_UPLOAD_BYTES) throw new UploadError('That file looks empty. Try choosing it again.')
  if (bytes.length > MAX_UPLOAD_BYTES) throw new UploadError('That photo is larger than 20 MB.', 413)
  if (looksLikeHeic(bytes))
    throw new UploadError('This photo is in the iPhone HEIC format. Choose it again from Photos so your phone sends a JPEG.', 415)
  const real = sniffImageType(bytes)
  if (!real) throw new UploadError('That file is not a photograph we can read. Please choose a JPEG, PNG or WebP.', 415)
  if (declared && declared !== real && !(declared === 'image/jpg' && real === 'image/jpeg'))
    throw new UploadError('That file is not the kind of picture it says it is. Please choose it again.', 415)
  return real
}
