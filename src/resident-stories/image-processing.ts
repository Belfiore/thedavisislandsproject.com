// Server only. Turns a contributor's original photograph into the two copies readers may see.
//
// - The picture is turned upright from its EXIF orientation, then every metadata block is dropped:
//   EXIF (camera, time, GPS location), XMP, IPTC and the embedded thumbnail. sharp writes no
//   metadata unless asked to, and we never ask. Colours are converted to sRGB.
// - "display" is at most 2000 px on its long side, "thumb" at most 640 px. Both are WebP.
// - The untouched original stays in private storage and is never served to the public.
import { createHash } from 'node:crypto'
import sharp, { type Metadata } from 'sharp'
import { MAX_PIXELS, MIN_SIDE, UploadError, checkUploadedBytes } from './upload-validation'

export type Derivatives = {
  display: Buffer
  thumb: Buffer
  width: number
  height: number
  sha256: string
  mimeType: string
}

export async function makeDerivatives(original: Uint8Array, declaredType?: string): Promise<Derivatives> {
  const mimeType = checkUploadedBytes(original, declaredType)
  const input = Buffer.from(original)
  let meta: Metadata
  try {
    meta = await sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).metadata()
  } catch {
    throw new UploadError('We could not read that photograph. It may be damaged. Try another copy.', 422)
  }
  if (!meta.width || !meta.height) throw new UploadError('We could not read the size of that photograph.', 422)
  if (Math.min(meta.width, meta.height) < MIN_SIDE)
    throw new UploadError('That picture is very small. Please choose a larger copy if you have one.', 422)

  const base = () =>
    sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error', animated: false })
      .rotate()
      .toColourspace('srgb')
  try {
    const display = await base()
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true })
    const thumb = await base()
      .resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer()
    return {
      display: display.data,
      thumb,
      width: display.info.width,
      height: display.info.height,
      sha256: createHash('sha256').update(input).digest('hex'),
      mimeType,
    }
  } catch {
    throw new UploadError('We could not prepare that photograph. Try another copy.', 422)
  }
}
