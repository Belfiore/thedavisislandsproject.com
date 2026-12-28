// The conflict register as readers see it. Shared by every page that shows register entries: the
// island timeline (scripts/compile-timeline.mjs) and the Sources & Evidence drawers of the two story
// series (scripts/compile-creation.mjs and scripts/compile-interwar.mjs).
//
// research/reports/conflicts.md is the researchers' working register, and some of its words are notes
// to them or to the site's editors: "Keep both.", "Batch 3: ...", "the current site ...". The site
// never edits it. src/content/conflict-wording.json gives, field by field, the words a reader sees in
// place of the register's, each entry with the reason it differs. This module parses the register,
// checks the wording against it, applies the wording, and stops a compile when a page would show a
// note to the editors.
//
// Whether a dispute is open stays the register's own: section() reads it from the register's status,
// and checkWording stops on a worded status that says otherwise.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

export const REGISTER = 'research/reports/conflicts.md'
export const WORDING = 'src/content/conflict-wording.json'

// ---- The register ----------------------------------------------------------------------------------
// Most entries are "## cfl-NNNN Title" with Sides and Claims lines. The waterfront batch writes
// "### cfl-NNNN, a dash, then the title" with "Position A (...)" and "Position B (...)" lines in place
// of Sides and no Claims line. An entry's fields end at the next heading of any level.
const entryHeading = (id) => new RegExp('\\n#{2,3} ' + id + '\\b')
/** Register text without its markdown: code ticks and bold markers go, the words stay. */
export const unmark = (text) =>
  String(text)
    .replace(/`/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim()
/** The register's header: "leaning" is a reasoned preference, still open. Only "Resolved" closes. */
export const isOpen = (status) => !/^resolved/i.test(String(status ?? '').replace(/^[*_\s]+/, ''))

export function section(register, id) {
  const parts = register.split(entryHeading(id))
  assert.ok(parts.length >= 2, 'Missing register entry ' + id)
  const body = parts.slice(1).find((p) => /\n- /.test(p))
  assert.ok(body, 'Register entry ' + id + ' has no fields')
  const [title, ...rest] = body.split(/\n#{1,6} /)[0].split('\n')
  const text = rest.join('\n')
  const field = (name) =>
    unmark(text.match(new RegExp('^- (?:\\*\\*)?' + name + ':(?:\\*\\*)? ?(.*)$', 'm'))?.[1] ?? '')
  const positions = [
    ...text.matchAll(/^- (?:\*\*)?(Position [A-Z](?: \([^)]*\))?):(?:\*\*)? ?(.*)$/gm),
  ].map((m) => `${m[1]}: ${unmark(m[2])}`)
  const listed = (name) =>
    (field(name).match(/(?:clm|occ)-\d+/g) ?? []).filter((m) => m.startsWith('clm-'))
  const status = field('Status') || field('Working status')
  return {
    id,
    // The title, without the dash some headings put between the id and the title.
    title: title.replace(/^\s*(?:[\u2013\u2014-]\s+)?/, '').trim(),
    sides: field('Sides') || field('What conflicts') || positions.join(' '),
    reason: field('Possible reason'),
    status,
    open: isOpen(status),
    // The claims the entry lists: its Claims line and its "Story pack claims (...)" line. A "Related
    // claim kept outside the register group" stays outside, as the register says. The timeline adds
    // every claim whose own conflict_refs name the entry (contextOf in compile-timeline.mjs).
    members: [...new Set([...listed('Claims'), ...listed('Story pack claims[^:]*')])],
  }
}

/** Every entry of the register, by id. */
export function parseRegister(register) {
  const ids = [...new Set([...register.matchAll(/\n#{2,3} (cfl-\d+)\b/g)].map((m) => m[1]))]
  return new Map(ids.map((id) => [id, section(register, id)]))
}

// ---- Notes to the editors --------------------------------------------------------------------------
/**
 * How the register writes a note to its researchers or the site's editors: about this site and its
 * copy, research batches, pull requests and file paths, and instructions. Each form comes from the
 * register, from notes it has put on a page and from notes it holds in entries no page shows yet. A
 * note found in an entry a page shows stops the compile until the entry has public wording.
 */
const NOTES = [
  /\bcurrent site\b/i,
  /\bthe site should\b/i,
  /\bsite['\u2019]s (?:record|story|text|page|copy)\b/i,
  /\b(?:site|timeline|story|card|chapter|page) copy\b/i,
  /\b(?:this|the) (?:PR|pull request)\b/,
  /\b(?:src|research|scripts|tests|public)\/[\w./-]+/,
  /\bbatch\s+\d/i,
  /\b(?:a later|the next|an earlier|this|that) batch\b/i,
  /\bkeep both\b/i,
  /\bkeep the others\b/i,
  /\bpresent all\b/i,
  /\bshould be (?:reviewed|checked|corrected|updated|removed|changed|reworded)\b/i,
  // An instruction: a sentence, clause or parenthetical that opens with one of these verbs. "Use of",
  // "Review of" and "Present-day" are words, not instructions.
  /(?:^|[.;:!?(]\s*)(?:do not|don['\u2019]t|keep|prefer|publish|avoid|cite|say|show|treat|retain)\b/i,
  /(?:^|[.;:!?(]\s*)(?:use|review)\b(?=\s+(?!of\b)\S)/i,
  /(?:^|[.;:!?(]\s*)present\s+(?:all|both|every|each|the|it|them)\b/i,
]
/** The first note to the editors in a text, as the text writes it, or null. */
export function editorNote(text) {
  for (const note of NOTES) {
    const found = String(text ?? '').match(note)
    if (found) return found[0].replace(/^[.;:!?(]\s*/, '').trim()
  }
  return null
}

// ---- Public wording --------------------------------------------------------------------------------
/** The fields of a register entry that a reader sees and that the wording can replace. */
export const WORDED = ['title', 'sides', 'reason', 'status']

/**
 * Checks the editors' public wording (src/content/conflict-wording.json) against the register. Each
 * entry is keyed by a register entry's id and gives:
 *   - title, sides, reason or status: the words a reader sees in place of the register's (an empty
 *     string shows nothing);
 *   - replaces: the register's words, as parseRegister reads them, for exactly the fields it words;
 *   - why: the reason readers do not see the register's own words.
 *
 * Stops on an entry the register lacks; on one no page shows, when `shown` (the ids every page shows)
 * is given, since stale wording would sit unread until a page shows the entry again, by then perhaps
 * untrue; on a field other than these, a missing why, or a replaces that does not cover exactly the
 * worded fields; when the register no longer says what an entry replaces, so a change by the
 * researchers is read before readers see old words beside it; when a worded status calls a dispute
 * open that the register resolved, or the reverse; on words that carry a note to the editors; and on
 * words `hits` (the copy rules) finds fault with.
 */
export function checkWording(wording, { register, shown, hits } = {}) {
  const fail = (message) => {
    throw new Error(WORDING + ': ' + message)
  }
  assert.ok(register instanceof Map, 'checkWording needs the parsed register')
  if (!wording || typeof wording !== 'object' || Array.isArray(wording))
    fail('must be an object keyed by conflict id')
  for (const [id, entry] of Object.entries(wording)) {
    const original = register.get(id)
    if (!original) fail(`${id} is worded, but the register has no such entry; remove it`)
    if (shown && !shown.has(id))
      fail(`${id} is worded, but no page shows it; remove the stale entry`)
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail(`${id} must be an object`)
    for (const k of Object.keys(entry))
      if (!WORDED.includes(k) && k !== 'replaces' && k !== 'why')
        fail(`${id} has unknown field ${k} (title, sides, reason, status, replaces and why only)`)
    if (typeof entry.why !== 'string' || !entry.why.trim())
      fail(`${id} needs a why: the reason readers do not see the register's own words`)
    const worded = WORDED.filter((k) => Object.hasOwn(entry, k))
    if (!worded.length) fail(`${id} words no field`)
    const replaces = entry.replaces
    if (!replaces || typeof replaces !== 'object' || Array.isArray(replaces))
      fail(`${id} needs replaces: the register's words for ${worded.join(', ')}`)
    for (const k of Object.keys(replaces))
      if (!worded.includes(k)) fail(`${id} replaces ${k}, which it does not word`)
    for (const k of worded) {
      if (typeof entry[k] !== 'string')
        fail(`${id} ${k} must be a string (an empty string shows none)`)
      if (!Object.hasOwn(replaces, k))
        fail(`${id} words ${k} but does not give the register's ${k} it replaces`)
      if (replaces[k] !== original[k])
        fail(
          `the register's ${k} of ${id} has changed since it was worded. Check the public words ` +
            `against it, then copy the register's words into replaces. They now read: ${JSON.stringify(original[k])}`,
        )
      const note = editorNote(entry[k])
      if (note) fail(`${id} ${k} has the note to the editors "${note}"`)
      const found = hits ? hits(entry[k]) : []
      if (found.length) fail(`${id} ${k} uses ${found.join(', ')}`)
    }
    if (entry.status && isOpen(entry.status) !== original.open)
      fail(
        `${id} status reads as ${isOpen(entry.status) ? 'open' : 'resolved'}, but the register ` +
          `${original.open ? 'holds the dispute open' : 'resolved it'}`,
      )
  }
  return wording
}

/** A register entry as readers see it: the public wording's field where it gives one, else the register's. */
export function publicConflict(entry, wording) {
  const words = Object.hasOwn(wording, entry.id) ? wording[entry.id] : {}
  const say = (k) => (Object.hasOwn(words, k) ? words[k] : entry[k])
  return {
    id: entry.id,
    title: say('title'),
    sides: say('sides'),
    reason: say('reason'),
    status: say('status'),
  }
}

/**
 * Stops when a dispute a page shows carries a note to the editors in a field the reader sees, naming
 * the dispute, the field and the page. The fix is public wording, never an edit to the register.
 */
export function assertNoEditorNotes(conflicts, page) {
  for (const c of conflicts)
    for (const k of WORDED) {
      const note = editorNote(c[k])
      if (note)
        throw new Error(
          `The ${k} of conflict ${c.id}, which ${page} shows, has the note to the editors "${note}". ` +
            `Give the entry public wording in ${WORDING}.`,
        )
    }
}

/** The register and the public wording, as the compilers read them from the repository root. */
export const readRegister = () => parseRegister(readFileSync(REGISTER, 'utf8'))
export const readWording = () => JSON.parse(readFileSync(WORDING, 'utf8'))
