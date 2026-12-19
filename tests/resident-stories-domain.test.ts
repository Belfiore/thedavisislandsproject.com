// Bylines and privacy, rich-text sanitizing (XSS), upload checks, dates and backend selection.
import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultByline, publicByline, validName, validPseudonym } from '../src/resident-stories/byline'
import { docText, makeExcerpt, quoteIsFromStory, safeHref, sanitizeDoc } from '../src/resident-stories/rich-text'
import { checkUploadRequest, checkUploadedBytes, sniffImageType, UploadError } from '../src/resident-stories/upload-validation'
import { DateError, decadesOf, toDateInput, toStoryDate } from '../src/resident-stories/dates'
import { backendMode, fixtureAllowed } from '../src/resident-stories/config'
import { safeNext } from '../src/resident-stories/next-path'
import { cleanLinks } from '../src/resident-stories/entities'

test('the byline defaults to first name and last initial, never the full last name', () => {
  assert.equal(defaultByline('Margaret', 'Whitaker'), 'Margaret W.')
  assert.equal(defaultByline('  margaret ', ' whitaker '), 'margaret W.')
  assert.equal(defaultByline('Seán', "O'Brien"), 'Seán O.')
  assert.equal(defaultByline('Ana', 'de la Cruz'), 'Ana D.')
  assert.equal(defaultByline('Ana', ''), 'Ana')
  const base = { first_name: 'Margaret', last_name: 'Whitaker', allow_pseudonym: false, pseudonym: 'Old Salt' }
  assert.equal(publicByline(base), 'Margaret W.', 'a pseudonym is used only when chosen')
  assert.equal(publicByline({ ...base, allow_pseudonym: true }), 'Old Salt')
  assert.equal(publicByline({ ...base, allow_pseudonym: true, pseudonym: 'me@example.com' }), 'Margaret W.', 'no emails as bylines')
  assert.ok(!publicByline(base).includes('Whitaker'))
  assert.ok(validName('Mary-Jo', 60))
  assert.ok(!validName('<b>Bob</b>', 60))
  assert.ok(!validName('', 60))
  assert.ok(!validPseudonym('https://spam.example'))
  assert.ok(validPseudonym('Island Kid 1962'))
})

test('rich text keeps only known blocks and marks; scripts, HTML and bad links never survive', () => {
  const evil = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>', marks: [{ type: 'bold' }, { type: 'bold' }, { type: 'code' }] }] },
      { type: 'html', html: '<img src=x onerror=alert(1)>' },
      { type: 'paragraph', attrs: { onclick: 'alert(1)', style: 'x' }, content: [{ type: 'text', text: 'click', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'data', marks: [{ type: 'link', attrs: { href: 'data:text/html,<script>' } }] }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'ok', marks: [{ type: 'link', attrs: { href: 'https://example.org/a?b=1', target: '_self', onclick: 'x' } }] }] },
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Becomes h2' }] },
      { type: 'iframe', attrs: { src: 'https://evil.example' } },
      { type: 'image', attrs: { src: 'https://evil.example/track.gif' } },
      { type: 'residentPhoto', attrs: { mediaId: 'not-a-uuid', src: 'https://evil.example' } },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'item \u202Eevil' }] }, { type: 'bulletList', content: [] }] }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'credentials', marks: [{ type: 'link', attrs: { href: 'https://user:pw@example.org' } }] }] },
    ],
  }
  const clean = sanitizeDoc(evil)
  const json = JSON.stringify(clean)
  assert.ok(!/javascript:|data:|onerror|onclick|iframe|"html"|"image"|"code"|target|style|user:pw/.test(json), json)
  assert.equal(clean.content[0].type, 'paragraph')
  // Text that looks like HTML is kept as text, and rendered by React as text.
  assert.deepEqual(clean.content[0], { type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>', marks: [{ type: 'bold' }] }] })
  assert.ok(json.includes('"href":"https://example.org/a?b=1"'))
  assert.ok(json.includes('{"type":"heading","attrs":{"level":2}'))
  assert.ok(!json.includes('\u202E'), 'bidirectional overrides removed')
  assert.ok(!json.includes('residentPhoto'))
  assert.deepEqual(sanitizeDoc('<p>hi</p>'), { type: 'doc', content: [] })
  assert.deepEqual(sanitizeDoc(null), { type: 'doc', content: [] })
  assert.equal(safeHref('JAVASCRIPT:alert(1)'), null)
  assert.equal(safeHref('//evil.example'), null)
  assert.equal(safeHref('http://localhost'), null)
  // Photos only from this story.
  const id = '0b7d8a2e-5f5e-4c1b-9c1b-2a4f3c2e1d00'
  const photos = { type: 'doc', content: [{ type: 'residentPhoto', attrs: { mediaId: id } }, { type: 'residentPhoto', attrs: { mediaId: id } }] }
  assert.equal(sanitizeDoc(photos, { mediaIds: new Set([id]) }).content.length, 1, 'once each')
  assert.equal(sanitizeDoc(photos, { mediaIds: new Set() }).content.length, 0)
})

test('size limits hold', () => {
  const huge = { type: 'doc', content: Array.from({ length: 5000 }, () => ({ type: 'paragraph', content: [{ type: 'text', text: 'x'.repeat(50) }] })) }
  const clean = sanitizeDoc(huge)
  assert.ok(clean.content.length <= 600)
  assert.ok(docText(clean).length <= 60000 + 600)
})

test('excerpts and quotes', () => {
  const doc = sanitizeDoc({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'We swam at the pool every Sunday after church, and my brother always raced the lifeguard. '.repeat(4) }] }] })
  const excerpt = makeExcerpt(doc, 80)
  assert.ok(excerpt.length <= 81 && excerpt.endsWith('…'))
  assert.ok(quoteIsFromStory('We swam at the pool   every Sunday after church', doc))
  assert.ok(!quoteIsFromStory('We swam in the ocean', doc))
  assert.ok(!quoteIsFromStory('We swam', doc), 'too short')
})

test('uploads are judged by their bytes, not their name or declared type', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(200).fill(0)])
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(200).fill(0)])
  const webp = new Uint8Array([...'RIFF'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [...'WEBPVP8 '].map((c) => c.charCodeAt(0)), new Array(200).fill(0)))
  const heic = new Uint8Array([0, 0, 0, 24, ...[...'ftypheic'].map((c) => c.charCodeAt(0)), ...new Array(200).fill(0)])
  const html = new TextEncoder().encode('<html><script>alert(1)</script>' + ' '.repeat(200))
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>' + ' '.repeat(200))
  assert.equal(sniffImageType(jpeg), 'image/jpeg')
  assert.equal(sniffImageType(png), 'image/png')
  assert.equal(sniffImageType(webp), 'image/webp')
  assert.equal(sniffImageType(html), null)
  assert.equal(sniffImageType(svg), null)
  assert.throws(() => checkUploadedBytes(html, 'image/jpeg'), UploadError)
  assert.throws(() => checkUploadedBytes(png, 'image/jpeg'), /not the kind of picture/)
  assert.throws(() => checkUploadedBytes(heic, 'image/jpeg'), /HEIC/)
  assert.equal(checkUploadedBytes(jpeg, 'image/jpeg'), 'image/jpeg')
  assert.throws(() => checkUploadRequest({ fileName: 'a.svg', mimeType: 'image/svg+xml', size: 1000 }), /JPEG, PNG or WebP/)
  assert.throws(() => checkUploadRequest({ fileName: 'a.jpg', mimeType: 'image/jpeg', size: 21 * 1024 * 1024 }), /20 MB/)
  assert.throws(() => checkUploadRequest({ fileName: 'a.jpg', mimeType: 'image/jpeg', size: 0 }), /empty/)
  assert.throws(() => checkUploadRequest({ fileName: 'a.heic', mimeType: 'image/heic', size: 1000 }), /HEIC/)
  assert.equal(checkUploadRequest({ fileName: '../../etc/passwd.jpg', mimeType: 'image/jpeg', size: 1000 }).fileName, '.._.._etc_passwd.jpg')
})

test('dates never require an exact day, and are stored as inclusive-exclusive intervals', () => {
  const now = new Date('2026-12-19T00:00:00Z')
  assert.deepEqual(toStoryDate({ precision: 'exact', exact: '2024-09-26' }, now), {
    date_precision: 'exact',
    date_start: '2024-09-26',
    date_end: '2024-09-27',
    date_label: 'September 26, 2024',
  })
  assert.equal(toStoryDate({ precision: 'approximate', year: '1962' }, now).date_label, 'About 1962')
  assert.deepEqual(toStoryDate({ precision: 'decade', decade: 1950 }, now), { date_precision: 'decade', date_start: '1950-01-01', date_end: '1960-01-01', date_label: 'The 1950s' })
  assert.equal(toStoryDate({ precision: 'range', from: 1958, to: 1964 }, now).date_end, '1965-01-01')
  assert.equal(toStoryDate({ precision: 'range', from: 1958, to: 1958 }, now).date_precision, 'year')
  assert.deepEqual(toStoryDate({ precision: 'unknown' }, now), { date_precision: 'unknown', date_start: null, date_end: null, date_label: 'Date not known' })
  assert.throws(() => toStoryDate({ precision: 'exact', exact: '2025-02-30' }, now), DateError)
  assert.throws(() => toStoryDate({ precision: 'exact', exact: '2030-01-01' }, now), DateError)
  assert.throws(() => toStoryDate({ precision: 'range', from: 1970, to: 1960 }, now), DateError)
  assert.throws(() => toStoryDate({ precision: 'decade', decade: 1955 }, now), DateError)
  assert.throws(() => toStoryDate({ precision: 'year', year: 1700 }, now), DateError)
  assert.deepEqual(decadesOf(toStoryDate({ precision: 'decade', decade: 1960 }, now)), [1960])
  assert.deepEqual(decadesOf(toStoryDate({ precision: 'range', from: 1958, to: 1971 }, now)), [1950, 1960, 1970])
  for (const input of [{ precision: 'range', from: 1958, to: 1964 }, { precision: 'decade', decade: 1940 }, { precision: 'exact', exact: '1999-12-31' }] as const)
    assert.deepEqual(toStoryDate(toDateInput(toStoryDate(input, now)), now), toStoryDate(input, now))
})

test('the fixture backend can never run on a host, and Supabase settings always win', () => {
  const folder = 'test-' + 'a'.repeat(32)
  assert.equal(backendMode({}), 'unconfigured')
  assert.equal(backendMode({ RESIDENT_STORIES_FIXTURE: '1', DIP_TEST_FOLDER: folder, NODE_ENV: 'production' }), 'fixture')
  assert.equal(backendMode({ RESIDENT_STORIES_FIXTURE: '1', NODE_ENV: 'development' }), 'fixture')
  assert.equal(backendMode({ RESIDENT_STORIES_FIXTURE: '1', NODE_ENV: 'production' }), 'unconfigured', 'a production server without a test folder')
  assert.equal(backendMode({ RESIDENT_STORIES_FIXTURE: '1', DIP_TEST_FOLDER: '../../etc', NODE_ENV: 'production' }), 'unconfigured')
  for (const host of ['VERCEL', 'VERCEL_ENV', 'NETLIFY', 'CF_PAGES', 'AWS_LAMBDA_FUNCTION_NAME'])
    assert.equal(fixtureAllowed({ RESIDENT_STORIES_FIXTURE: '1', DIP_TEST_FOLDER: folder, NODE_ENV: 'development', [host]: '1' }), false, host)
  const supa = { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a', SUPABASE_SERVICE_ROLE_KEY: 's' }
  assert.equal(backendMode({ ...supa, RESIDENT_STORIES_FIXTURE: '1', NODE_ENV: 'development' }), 'supabase')
  assert.equal(backendMode({ ...supa, SUPABASE_SERVICE_ROLE_KEY: '' }), 'unconfigured')
})

test('sign-in returns only to pages on this site', () => {
  assert.equal(safeNext('/stories/write?place=plc-0008'), '/stories/write?place=plc-0008')
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/api/resident-stories/admin', 'javascript:alert(1)', 42])
    assert.equal(safeNext(bad), '/account/stories', String(bad))
})

test('links are to known records by stable id only', () => {
  const links = cleanLinks([
    { entity_type: 'event', entity_id: 'evt-1222' },
    { entity_type: 'event', entity_id: 'evt-1222' },
    { entity_type: 'place', entity_id: 'Marjorie Park' },
    { entity_type: 'event', entity_id: 'evt-9999' },
    { entity_type: 'island_story', entity_id: 'helen-wainwright' },
    { entity_type: 'admin', entity_id: 'x' },
  ])
  assert.deepEqual(links, [
    { entity_type: 'event', entity_id: 'evt-1222' },
    { entity_type: 'island_story', entity_id: 'helen-wainwright' },
  ])
})
