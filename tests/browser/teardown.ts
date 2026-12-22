import { rmdirSync, rmSync, unlinkSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export default function teardown() {
  const folder = process.env.DIP_TEST_FOLDER
  if (process.env.TEST_URL || !folder || !/^test-[a-f0-9]{32}$/.test(folder)) return
  const root = join(process.cwd(), '.local', 'community', folder)
  const database = join(root, 'review.db')
  if (existsSync(database)) unlinkSync(database)
  if (existsSync(root)) rmdirSync(root)
  // The Resident Stories fixture: its JSON store and the test photos, all disposable.
  rmSync(join(process.cwd(), '.local', 'resident-stories', folder), { recursive: true, force: true })
  rmSync(join(process.cwd(), '.next-hosted'), { recursive: true, force: true })
  rmSync(join(process.cwd(), '.next-fixture'), { recursive: true, force: true })
}
