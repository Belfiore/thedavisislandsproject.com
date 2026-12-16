import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

if (!process.stdout.isTTY) throw new Error('Open a local terminal to display your editor key.')
const folder = join(process.cwd(), '.local', 'community')
mkdirSync(folder, { recursive: true, mode: 0o700 })
const file = join(folder, 'editor.key')
try {
  writeFileSync(file, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 })
} catch (e) {
  if (e.code !== 'EEXIST') throw e
}
console.log('Paste this private key only into the local /admin page. Keep it out of chat and Git.')
console.log(readFileSync(file, 'utf8').trim())
