import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'
import { searchCatalog, type Found } from '../src/components/header-search'
import { places } from '../src/content/records'
import { stories } from '../src/content/stories'

// The header's search, and where its script may travel. The search reads the whole catalog, so it
// lives in header-search.ts, which the header fetches when Search is first used. Two rules keep the
// catalog out of every page's first load, and the last two tests here hold them by reading the
// imports. tests/browser/search-load.spec.ts holds the same thing against the built site.

const count = (found: Found) => Object.fromEntries(Object.entries(found).map(([group, rows]) => [group, rows.length]))

test('an empty search box lists every place and every Island Story, and nothing else', () => {
  for (const term of ['', ' ', '   ']) {
    const found = searchCatalog(term)
    assert.deepEqual(found.places.map((p) => p.name), places.map((p) => p.name))
    assert.deepEqual(found.stories.map((s) => s.slug), stories.map((s) => s.slug))
    assert.deepEqual(count(found), { places: places.length, businesses: 0, stories: stories.length, series: 0, moments: 0, prints: 0 })
  }
})

test('a result is plain values, so the empty list can cross from the layout to the header', () => {
  for (const term of ['', 'pool', 'Palmerin', '1926']) {
    const found = searchCatalog(term)
    assert.deepEqual(JSON.parse(JSON.stringify(found)), found)
  }
  // The list sent with every page stays small.
  assert.ok(JSON.stringify(searchCatalog('')).length < 4000)
})

test('each group finds what the header prints for it', () => {
  // A place by its address, however the street is written.
  for (const term of ['238 East Davis', '238 e davis blvd'])
    assert.deepEqual(searchCatalog(term).places, [
      { href: '/explore?place=bay-isle-building&year=2026', name: 'Bay Isle Commercial Building', address: '238 East Davis Boulevard' },
    ])
  // An early business, with where it stood, also by its record's id.
  const palmerin = { id: 'occ-0003', name: 'Palmerin Hotel', where: '115 Davis Boulevard' }
  assert.deepEqual(searchCatalog('Palmerin').businesses, [palmerin])
  assert.deepEqual(searchCatalog('occ-0003').businesses, [palmerin])
  // A chapter of a series, and the series itself by its name.
  assert.deepEqual(searchCatalog('Palmerin').series, [
    { href: '/stories/after-1945/islands-club-at-the-palmerin', title: 'The Islands Club at the Palmerin' },
  ])
  assert.ok(searchCatalog('two muddy islands').series.some((s) => s.href === '/stories/creation-1924-1926/two-muddy-islands'))
  // An Island Story with the full stops and spaces of initials ignored.
  for (const term of ['D. P. Davis', 'dp davis', 'D.P.DAVIS'])
    assert.ok(searchCatalog(term).stories.some((s) => s.slug === 'disappearance-of-d-p-davis'), term)
  // A photograph by its print number, with its date.
  assert.deepEqual(searchCatalog('PA 6926').prints.map((p) => [p.id, p.date]), [[7769, 'February 28, 1952']])
  // A card of the island timeline by its title, by a year it covers, and with its date as printed.
  const burns = searchCatalog('Coliseum burns').moments
  assert.deepEqual(burns.map((m) => m.href), ['/timeline#1967-01-26-coliseum-burns'])
  assert.equal(burns[0].date, 'January 26, 1967')
  assert.ok(searchCatalog('1967').moments.some((m) => m.slug === '1967-01-26-coliseum-burns'))
})

test('the words are looked for as typed: no such place finds nothing', () => {
  // Not its single words: the timeline has a card "A jet falls on Geneva Place".
  assert.ok(searchCatalog('Geneva Place').moments.length > 0)
  assert.deepEqual(count(searchCatalog('No such place')), { places: 0, businesses: 0, stories: 0, series: 0, moments: 0, prints: 0 })
  // Capitals and the space around the words make no difference.
  assert.deepEqual(searchCatalog('  POOL '), searchCatalog('pool'))
})

// What follows reads the source's imports: those kept when the file is built, so not types, and
// not what a file fetches later with import().

const root = fileURLToPath(new URL('..', import.meta.url))
const named = (file: string) => relative(root, file)

function imports(file: string): string[] {
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, kind)
  const found: string[] = []
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause
      if (clause?.isTypeOnly) continue
      const names = clause?.namedBindings
      if (clause && !clause.name && names && ts.isNamedImports(names) && names.elements.length > 0 && names.elements.every((e) => e.isTypeOnly))
        continue
      found.push((statement.moduleSpecifier as ts.StringLiteral).text)
    } else if (ts.isExportDeclaration(statement) && statement.moduleSpecifier && !statement.isTypeOnly)
      found.push((statement.moduleSpecifier as ts.StringLiteral).text)
  }
  return found
}

/** The file an import names, or null for a package. */
function locate(from: string, name: string) {
  const base = name.startsWith('@/') ? join(root, 'src', name.slice(2)) : name.startsWith('.') ? resolve(dirname(from), name) : null
  if (!base) return null
  for (const end of ['', '.ts', '.tsx', '/index.ts', '/index.tsx'])
    if (existsSync(base + end) && statSync(base + end).isFile()) return base + end
  throw new Error(`${named(from)} imports ${name}, which was not found`)
}

const isClient = (file: string) =>
  /\.tsx?$/.test(file) && /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*(['"])use client\1/.test(readFileSync(file, 'utf8'))

/** Every file and package reached from `entry` by imports. With `server`, a Client Component is reached and not read further. */
function reach(entry: string, server = false) {
  const files = new Set<string>()
  const packages = new Set<string>()
  const queue = [join(root, entry)]
  while (queue.length) {
    const file = queue.pop()!
    if (files.has(file)) continue
    files.add(file)
    if (!/\.tsx?$/.test(file) || (server && files.size > 1 && isClient(file))) continue
    for (const name of imports(file)) {
      const target = locate(file, name)
      if (target) queue.push(target)
      else packages.add(name)
    }
  }
  files.delete(join(root, entry))
  return { files: [...files].map(named).sort(), packages: [...packages].sort() }
}

test('nothing the header imports reaches the catalog: it is in every page’s first load', () => {
  // The header, and the other Client Components the root layout and the not-found page draw.
  for (const entry of ['src/components/header.tsx', 'src/components/footer.tsx', 'src/components/fragment-history.tsx', 'src/components/missing.tsx']) {
    const { files } = reach(entry)
    assert.deepEqual(
      files.filter((file) => file.startsWith('src/content/') || file.endsWith('.json') || file.endsWith('header-search.ts')),
      [],
      `${entry} imports part of the catalog. It may only fetch it, as the header fetches header-search.ts.`,
    )
  }
  // The search is fetched, and it is the only thing that is.
  const header = readFileSync(join(root, 'src/components/header.tsx'), 'utf8')
  assert.deepEqual(header.match(/\bimport\(\s*'[^']+'\s*\)/g), ["import('./header-search')"])
})

test('the root layout and the home page draw no Client Component in common from the server', () => {
  // Next's webpack build lists a Client Component that both draw from the server with the home
  // page's scripts, and then every page fetches the home page's script, the Village's records and
  // the catalog among it (src/components/footer.tsx). The not-found page is sent with every page too.
  const client = (entry: string) => {
    const { files, packages } = reach(entry, true)
    // Packages whose components are Client Components. A file is one if it says so.
    const components = packages.filter((name) => /^next\/(link|image|script|form|dynamic)$/.test(name) || name === 'lucide-react')
    return [...files.filter((file) => isClient(join(root, file))), ...components]
  }
  const layout = client('src/app/layout.tsx')
  const missing = client('src/app/not-found.tsx')
  const home = client('src/app/page.tsx')
  assert.deepEqual(layout, ['src/components/footer.tsx', 'src/components/fragment-history.tsx', 'src/components/header.tsx'])
  assert.deepEqual(missing, ['src/components/missing.tsx'])
  assert.ok(home.includes('next/link'), 'the home page draws links from the server, which is why the layout must not')
  assert.deepEqual(
    [...layout, ...missing].filter((name) => home.includes(name)),
    [],
    'Drawn from the server by the root layout or the not-found page, and by the home page as well: every page would fetch the home page’s script for it.',
  )
})
