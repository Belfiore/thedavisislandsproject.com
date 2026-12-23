import { rmdirSync, rmSync, unlinkSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fixture, hosted } from './servers'

export default function teardown() {
  const folder = process.env.DIP_TEST_FOLDER
  if (process.env.TEST_URL || !folder || !/^test-[a-f0-9]{32}$/.test(folder)) return
  const root = join(process.cwd(), '.local', 'community', folder)
  const database = join(root, 'review.db')
  if (existsSync(database)) unlinkSync(database)
  if (existsSync(root)) rmdirSync(root)
  // The Resident Stories fixture: its JSON store and the test photos, all disposable.
  rmSync(join(process.cwd(), '.local', 'resident-stories', folder), { recursive: true, force: true })
  // Each server's copy of the build (playwright.config.ts). The next run makes fresh ones.
  for (const { build } of [fixture, hosted]) rmSync(join(process.cwd(), build), { recursive: true, force: true })
}
