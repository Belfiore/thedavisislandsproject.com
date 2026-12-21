// Compares two pictures of the atlas pixel by pixel: how far apart they are on average, at worst,
// and over how much of the picture. For checking that a change to the lighting or the drawing
// leaves a view as it was. Not a test.
//
//   node scripts/atlas-compare.mjs before.png after.png [--diff out.png] [--clip x,y,w,h]
//
// Prints the mean and the largest difference of any channel (0 to 255), and the share of pixels
// that differ by more than 2, 8 and 24 in any channel. --diff writes the differences, ten times
// over, as a picture.
import sharp from 'sharp'

const argv = process.argv.slice(2)
const flag = (name) => {
  const i = argv.indexOf('--' + name)
  return i < 0 ? undefined : argv[i + 1]
}
const [first, second] = argv.filter((a, i) => !a.startsWith('--') && !(argv[i - 1] ?? '').startsWith('--'))
if (!first || !second) {
  console.error('usage: node scripts/atlas-compare.mjs before.png after.png [--diff out.png] [--clip x,y,w,h]')
  process.exit(2)
}
const clip = flag('clip')?.split(',').map(Number)
const read = async (file) => {
  let image = sharp(file).removeAlpha()
  if (clip) image = image.extract({ left: clip[0], top: clip[1], width: clip[2], height: clip[3] })
  return image.raw().toBuffer({ resolveWithObject: true })
}
const a = await read(first),
  b = await read(second)
if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
  console.error(`sizes differ: ${a.info.width}x${a.info.height} and ${b.info.width}x${b.info.height}`)
  process.exit(1)
}
const pixels = a.info.width * a.info.height
let sum = 0,
  worst = 0,
  over2 = 0,
  over8 = 0,
  over24 = 0
const diff = Buffer.alloc(pixels * 3)
for (let p = 0; p < pixels; p++) {
  let most = 0
  for (let c = 0; c < 3; c++) {
    const d = Math.abs(a.data[p * 3 + c] - b.data[p * 3 + c])
    sum += d
    if (d > most) most = d
    diff[p * 3 + c] = Math.min(255, d * 10)
  }
  if (most > worst) worst = most
  if (most > 2) over2++
  if (most > 8) over8++
  if (most > 24) over24++
}
const share = (n) => ((100 * n) / pixels).toFixed(3) + '%'
const result = { mean: +(sum / (pixels * 3)).toFixed(4), worst, over2: share(over2), over8: share(over8), over24: share(over24), pixels }
console.log(JSON.stringify(result))
const out = flag('diff')
if (out) await sharp(diff, { raw: { width: a.info.width, height: a.info.height, channels: 3 } }).png().toFile(out)
