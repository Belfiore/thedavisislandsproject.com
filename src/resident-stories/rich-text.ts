// The story body: a small, fixed set of blocks and marks, stored as JSON and never as HTML.
//
// sanitizeDoc rebuilds a fresh document from whatever it is given. Anything it does not know is
// dropped, not escaped: unknown nodes, unknown marks, attributes, HTML-looking strings that are
// only ever text, links that are not plain web addresses, and photos that do not belong to the
// story. Pages render the result with React elements (components/resident-stories/story-body.tsx),
// so no string from a contributor is ever parsed as markup.
import type {
  Block,
  InlineNode,
  ListItem,
  Mark,
  Paragraph,
  StoryDoc,
} from './types'

export const LIMITS = {
  blocks: 600,
  listItems: 200,
  textChars: 60000,
  nodeText: 10000,
  href: 2048,
  photos: 40,
}

export const emptyDoc = (): StoryDoc => ({ type: 'doc', content: [] })

const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)

/** Control characters (except tab and newline) and bidirectional overrides are removed. */
function cleanText(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\r\n?/g, '\n')
    .slice(0, LIMITS.nodeText)
}

/** Only absolute http(s) addresses, with no credentials and no spaces. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!raw || raw.length > LIMITS.href || /[\s\\<>"'`]/.test(raw)) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password || !url.hostname.includes('.')) return null
  return url.href
}

function marks(input: unknown): Mark[] {
  if (!Array.isArray(input)) return []
  const out: Mark[] = []
  for (const m of input.slice(0, 6)) {
    if (!isObject(m)) continue
    if ((m.type === 'bold' || m.type === 'italic') && !out.some((x) => x.type === m.type))
      out.push({ type: m.type })
    if (m.type === 'link' && !out.some((x) => x.type === 'link')) {
      const href = safeHref(isObject(m.attrs) ? m.attrs.href : undefined)
      if (href) out.push({ type: 'link', attrs: { href } })
    }
  }
  return out
}

function inline(input: unknown, budget: { chars: number }): InlineNode[] {
  if (!Array.isArray(input)) return []
  const out: InlineNode[] = []
  for (const n of input) {
    if (!isObject(n)) continue
    if (n.type === 'hardBreak') {
      if (out.length) out.push({ type: 'hardBreak' })
      continue
    }
    if (n.type !== 'text') continue
    let text = cleanText(n.text)
    if (!text) continue
    if (budget.chars <= 0) break
    text = text.slice(0, budget.chars)
    budget.chars -= text.length
    const m = marks(n.marks)
    const prev = out[out.length - 1]
    // Merge neighbours with the same marks so stored documents stay small and comparable.
    if (prev && prev.type === 'text' && JSON.stringify(prev.marks ?? []) === JSON.stringify(m))
      prev.text += text
    else out.push(m.length ? { type: 'text', text, marks: m } : { type: 'text', text })
  }
  while (out.length && out[out.length - 1].type === 'hardBreak') out.pop()
  return out
}

function paragraph(input: unknown, budget: { chars: number }): Paragraph {
  const content = isObject(input) ? inline(input.content, budget) : []
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' }
}

/** Lists and quotes hold paragraphs only. Nested lists are flattened into paragraphs. */
function paragraphs(input: unknown, budget: { chars: number }): Paragraph[] {
  if (!Array.isArray(input)) return []
  const out: Paragraph[] = []
  for (const n of input) {
    if (!isObject(n)) continue
    if (n.type === 'paragraph' || n.type === 'heading') out.push(paragraph(n, budget))
    else if (n.type === 'bulletList' || n.type === 'orderedList' || n.type === 'blockquote')
      for (const child of Array.isArray(n.content) ? n.content : [])
        out.push(...paragraphs(isObject(child) && child.type === 'listItem' ? child.content : [child], budget))
  }
  return out
}

function listItems(input: unknown, budget: { chars: number }): ListItem[] {
  if (!Array.isArray(input)) return []
  const out: ListItem[] = []
  for (const n of input.slice(0, LIMITS.listItems)) {
    if (!isObject(n) || n.type !== 'listItem') continue
    const content = paragraphs(n.content, budget)
    out.push({ type: 'listItem', content: content.length ? content : [{ type: 'paragraph' }] })
  }
  return out
}

export type SanitizeOptions = {
  /** Photos that belong to this story. A photo block naming any other id is dropped. */
  mediaIds?: ReadonlySet<string>
}

export function sanitizeDoc(input: unknown, options: SanitizeOptions = {}): StoryDoc {
  const doc = emptyDoc()
  if (!isObject(input) || input.type !== 'doc' || !Array.isArray(input.content)) return doc
  const budget = { chars: LIMITS.textChars }
  const seenPhotos = new Set<string>()
  for (const n of input.content) {
    if (doc.content.length >= LIMITS.blocks) break
    if (!isObject(n)) continue
    let block: Block | null = null
    switch (n.type) {
      case 'paragraph':
        block = paragraph(n, budget)
        break
      case 'heading': {
        const level = isObject(n.attrs) && n.attrs.level === 3 ? 3 : 2
        const content = inline(n.content, budget)
        block = content.length ? { type: 'heading', attrs: { level }, content } : null
        break
      }
      case 'bulletList':
      case 'orderedList': {
        const content = listItems(n.content, budget)
        if (!content.length) break
        if (n.type === 'bulletList') block = { type: 'bulletList', content }
        else {
          const raw = isObject(n.attrs) ? Number(n.attrs.start) : 1
          const start = Number.isInteger(raw) && raw >= 1 && raw <= 9999 ? raw : 1
          block = start === 1 ? { type: 'orderedList', content } : { type: 'orderedList', attrs: { start }, content }
        }
        break
      }
      case 'blockquote': {
        const content = paragraphs(n.content, budget)
        block = content.length ? { type: 'blockquote', content } : null
        break
      }
      case 'residentPhoto': {
        const id = isObject(n.attrs) ? n.attrs.mediaId : undefined
        if (
          typeof id === 'string' &&
          /^[0-9a-f-]{36}$/i.test(id) &&
          (!options.mediaIds || options.mediaIds.has(id)) &&
          !seenPhotos.has(id) &&
          seenPhotos.size < LIMITS.photos
        ) {
          seenPhotos.add(id)
          block = { type: 'residentPhoto', attrs: { mediaId: id.toLowerCase() } }
        }
        break
      }
    }
    if (block) doc.content.push(block)
  }
  // Trailing empty paragraphs carry nothing.
  while (doc.content.length) {
    const last = doc.content[doc.content.length - 1]
    if (last.type === 'paragraph' && !last.content?.length) doc.content.pop()
    else break
  }
  return doc
}

function inlineText(nodes: InlineNode[] | undefined) {
  return (nodes ?? []).map((n) => (n.type === 'text' ? n.text : '\n')).join('')
}

/** The story's words as plain text, one block per line. Used for excerpts, search and quotes. */
export function docText(doc: StoryDoc): string {
  const lines: string[] = []
  for (const b of doc.content) {
    if (b.type === 'paragraph' || b.type === 'heading') lines.push(inlineText(b.content))
    else if (b.type === 'blockquote') for (const p of b.content) lines.push(inlineText(p.content))
    else if (b.type === 'bulletList' || b.type === 'orderedList')
      for (const item of b.content) for (const p of item.content) lines.push(inlineText(p.content))
  }
  return lines.filter((l) => l.trim()).join('\n')
}

export const wordCount = (doc: StoryDoc) => docText(doc).split(/\s+/).filter(Boolean).length

export const docMediaIds = (doc: StoryDoc) =>
  doc.content.flatMap((b) => (b.type === 'residentPhoto' ? [b.attrs.mediaId] : []))

/** The opening of the story, cut at a word, for cards and search results. */
export function makeExcerpt(doc: StoryDoc, max = 220): string {
  const text = docText(doc).replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max + 1)
  const at = cut.lastIndexOf(' ')
  return cut.slice(0, at > max * 0.6 ? at : max).replace(/[\s,;:.]+$/, '') + '…'
}

/** Whitespace-insensitive comparison used to check that a homepage quote comes from the story. */
export const normalizeForQuote = (text: string) =>
  text.normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim()

export function quoteIsFromStory(quote: string, doc: StoryDoc) {
  const q = normalizeForQuote(quote)
  return q.length >= 12 && q.length <= 320 && normalizeForQuote(docText(doc)).includes(q)
}
