// What a page's first load costs in script: every script the page's own HTML asks for, raw and
// gzipped. The HTML is read as the server sends it, before any script has run, so what is counted is
// what a first visit downloads before the page can answer a tap. Chunks a page fetches later, when
// something is used, are not in its HTML and are not counted. Nor is what the router fetches ahead
// for the links in view once the page is running.
//
// A script marked nomodule (Next's polyfills) is named in the HTML, and a current browser never
// fetches it. It is counted, as the audit of December 28, 2026 counted it, and the total without
// it is given beside.
//
//   npm run build && npm run start -- --port 3210
//   node scripts/first-load.mjs --base http://127.0.0.1:3210 /about / /explore /tour
//
// --json prints the figures as JSON. --mark <text> (repeatable) also says which of those scripts
// hold the text, to find the chunk a piece of data travels in.
import { gzipSync } from 'node:zlib'

const args = process.argv.slice(2)
const paths = []
const marks = []
let base = 'http://127.0.0.1:3000'
let json = false
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--base') base = args[++i]
  else if (args[i] === '--mark') marks.push(args[++i])
  else if (args[i] === '--json') json = true
  else paths.push(args[i])
}
if (!paths.length) paths.push('/about', '/', '/explore', '/tour')

/**
 * The scripts a page's HTML names: script elements, and preloads of scripts. Each address is paired
 * with whether every mention of it is nomodule.
 */
function scriptsOf(html) {
  const found = new Map()
  const add = (address, legacy) => {
    const src = address.replace(/&amp;/g, '&')
    found.set(src, legacy && (found.get(src) ?? true))
  }
  for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
    const src = /\ssrc="([^"]+)"/.exec(tag)
    if (src) add(src[1], /\snomodule\b/i.test(tag))
  }
  for (const [tag] of html.matchAll(/<link\b[^>]*>/g)) {
    if (!/\srel="(?:preload|modulepreload)"/.test(tag)) continue
    if (/\srel="preload"/.test(tag) && !/\sas="script"/.test(tag)) continue
    const href = /\shref="([^"]+)"/.exec(tag)
    if (href) add(href[1], false)
  }
  return [...found]
}

const bodies = new Map()
async function body(url) {
  if (!bodies.has(url)) {
    const response = await fetch(url, { headers: { 'accept-encoding': 'identity' } })
    if (!response.ok) throw new Error(response.status + ' for ' + url)
    const bytes = Buffer.from(await response.arrayBuffer())
    bodies.set(url, { bytes, raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length })
  }
  return bodies.get(url)
}

const kB = (n) => (n / 1000).toFixed(1) + ' kB'
const report = []
for (const path of paths) {
  // A missing page is measured too: its 404 is a page like any other, the layout's alone.
  const response = await fetch(new URL(path, base), { headers: { 'accept-encoding': 'identity' } })
  if (response.status >= 500) throw new Error(response.status + ' for ' + path)
  const html = await response.text()
  const scripts = []
  for (const [src, legacy] of scriptsOf(html)) {
    const { bytes, raw, gzip } = await body(new URL(src, base).href)
    const text = marks.length ? bytes.toString('utf8') : ''
    scripts.push({ src, raw, gzip, legacy, marks: marks.filter((mark) => text.includes(mark)) })
  }
  scripts.sort((a, b) => b.raw - a.raw)
  const sum = (list, key) => list.reduce((total, s) => total + s[key], 0)
  const current = scripts.filter((s) => !s.legacy)
  report.push({
    path,
    count: scripts.length,
    raw: sum(scripts, 'raw'),
    gzip: sum(scripts, 'gzip'),
    // What a current browser fetches of it: all but the nomodule scripts.
    currentRaw: sum(current, 'raw'),
    currentGzip: sum(current, 'gzip'),
    html: Buffer.byteLength(html),
    scripts,
  })
}

if (json) console.log(JSON.stringify(report, null, 2))
else
  for (const page of report) {
    console.log(
      `${page.path}: ${page.count} scripts, ${kB(page.raw)} raw, ${kB(page.gzip)} gzipped` +
        ` (without nomodule ${kB(page.currentRaw)}, ${kB(page.currentGzip)}; HTML ${kB(page.html)})`,
    )
    for (const s of page.scripts)
      console.log(
        `  ${kB(s.raw).padStart(10)} ${kB(s.gzip).padStart(10)}  ${s.src.replace(/^\/_next\/static\/chunks\//, '')}` +
          (s.legacy ? '  (nomodule)' : '') +
          (s.marks.length ? '  <- ' + s.marks.join(', ') : ''),
      )
  }
