// Reads a source file's imports, to say what a file brings with it into a page's script. The
// imports read are those kept when the file is built, so not types, and not what a file fetches
// later with import(), which `fetchedLater` lists apart. tests/header-search.test.ts and
// tests/home-records.test.ts hold the catalog out of the first load with it.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

export const root = fileURLToPath(new URL('../..', import.meta.url))
export const named = (file: string) => relative(root, file)

const parse = (file: string) =>
  ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

export function imports(file: string): string[] {
  const found: string[] = []
  for (const statement of parse(file).statements) {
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

/** What a file fetches later, when its code asks: the names in its import() calls. */
export function fetchedLater(file: string): string[] {
  const found: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [name] = node.arguments
      found.push(name && ts.isStringLiteralLike(name) ? name.text : '(not a plain name)')
    }
    ts.forEachChild(node, visit)
  }
  visit(parse(file))
  return found
}

/** The file an import names, or null for a package. */
export function locate(from: string, name: string) {
  const base = name.startsWith('@/') ? join(root, 'src', name.slice(2)) : name.startsWith('.') ? resolve(dirname(from), name) : null
  if (!base) return null
  for (const end of ['', '.ts', '.tsx', '/index.ts', '/index.tsx'])
    if (existsSync(base + end) && statSync(base + end).isFile()) return base + end
  throw new Error(`${named(from)} imports ${name}, which was not found`)
}

export const isClient = (file: string) =>
  /\.tsx?$/.test(file) && /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*(['"])use client\1/.test(readFileSync(file, 'utf8'))

/** Every file and package reached from `entry` by imports. With `server`, a Client Component is reached and not read further. */
export function reach(entry: string, server = false) {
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

/**
 * The Client Components a page or layout draws from the server: the files marked 'use client' that
 * it reaches through files that are not, and the packages whose components are Client Components.
 */
export function drawnFromServer(entry: string) {
  const { files, packages } = reach(entry, true)
  // Packages whose components are Client Components. A file is one if it says so.
  const components = packages.filter((name) => /^next\/(link|image|script|form|dynamic)$/.test(name) || name === 'lucide-react')
  return [...files.filter((file) => isClient(join(root, file))), ...components]
}
