// Gives one browser-test server its own copy of the production build, before it starts
// (playwright.config.ts). The copy goes where the server will look for it: NEXT_DIST_DIR, which
// next.config.ts reads as distDir. Whatever an earlier run left there is removed first.
//
// The copy is the build as `npm run build` left it, timestamps included: Next dates a prerendered
// page from its file, so a page keeps the age it was built with. Only the compiler's cache is left
// out, most of .next, which `next build` reads and `next start` never does. Where the disk can
// clone a file (APFS, Btrfs, XFS) it is cloned rather than copied.
import { constants, cpSync, existsSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const build = '.next'
const target = process.env.NEXT_DIST_DIR ?? ''
// Only a folder beside .next named for its server, so a wrong value can never remove anything else.
if (!/^\.next-[a-z]+$/.test(target)) {
  console.error(
    `NEXT_DIST_DIR must name the server's own copy of ${build}, such as .next-hosted, not "${target}".`,
  )
  process.exit(1)
}
if (!existsSync(join(build, 'BUILD_ID'))) {
  console.error(`There is no production build in ${build} to copy. Run npm run build first.`)
  process.exit(1)
}
const compilerCache = resolve(build, 'cache', 'webpack')
rmSync(target, { recursive: true, force: true })
cpSync(build, target, {
  recursive: true,
  preserveTimestamps: true,
  verbatimSymlinks: true,
  mode: constants.COPYFILE_FICLONE,
  filter: (source) => resolve(source) !== compilerCache,
})
